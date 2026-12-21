/* M-Ploy App service worker.
 *
 * Strategy (deliberately conservative so auth/payments/kids never break):
 * - App shell + static assets (JS/CSS/fonts/icons/images): cache-first with
 *   background refresh. Hashed Vite assets are immutable.
 * - Page navigations: network-first, falling back to the cached shell, then
 *   the offline page.
 * - API/auth/payment traffic (Supabase, Paystack, Google): network-only,
 *   never cached. POSTs are never intercepted.
 */
const VERSION = "mploy-v3";
const SHELL_CACHE = `${VERSION}-shell`;
const STATIC_CACHE = `${VERSION}-static`;
const SHELL_URLS = ["/", "/offline.html", "/manifest.webmanifest", "/icons/icon-192.png", "/icons/icon-512.png"];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(SHELL_CACHE).then((cache) => cache.addAll(SHELL_URLS)).then(() => self.skipWaiting()),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => !k.startsWith(VERSION)).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

const NETWORK_ONLY_HOSTS = [
  /\.supabase\.co$/,
  /paystack\.com$/,
  /paystack\.co$/,
  /google\.com$/,
  /googleapis\.com$/,
  /gstatic\.com$/,
  /googlesyndication\.com$/,
  /doubleclick\.net$/,
];

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") return;

  let url;
  try {
    url = new URL(request.url);
  } catch {
    return;
  }

  // Never cache API, auth or payment traffic.
  if (NETWORK_ONLY_HOSTS.some((pattern) => pattern.test(url.hostname))) return;
  if (url.pathname.startsWith("/download/mploy.apk")) return;

  // Page navigations: network-first so users always get the latest release,
  // with the cached shell / offline page as fallback.
  if (request.mode === "navigate") {
    event.respondWith(
      fetch(request)
        .then((response) => {
          const copy = response.clone();
          caches.open(SHELL_CACHE).then((cache) => cache.put("/", copy));
          return response;
        })
        .catch(async () => {
          const cache = await caches.open(SHELL_CACHE);
          return (await cache.match("/")) || (await cache.match("/offline.html"));
        }),
    );
    return;
  }

  // Same-origin static assets: cache-first, refresh in background.
  if (url.origin === self.location.origin) {
    event.respondWith(
      caches.open(STATIC_CACHE).then(async (cache) => {
        const cached = await cache.match(request);
        const network = fetch(request)
          .then((response) => {
            if (response.ok) cache.put(request, response.clone());
            return response;
          })
          .catch(() => cached);
        return cached || network;
      }),
    );
  }
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const href = (event.notification.data && event.notification.data.href) || "/app/notifications";
  event.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((clients) => {
      for (const client of clients) {
        if ("focus" in client) { client.navigate(href); return client.focus(); }
      }
      return self.clients.openWindow(href);
    }),
  );
});
