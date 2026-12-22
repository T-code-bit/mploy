import { createRoot } from "react-dom/client";
import App from "./App.tsx";
import "./index.css";
import { initNativeShell } from "./lib/native";
import { registerServiceWorker } from "./lib/pwa";

// Main website sticks to a white/light background; dark mode is app-only
// (installed APK/PWA or ?app=1 QA), so app settings never darken the site.
try {
  const appMode = !!(window as unknown as { Capacitor?: { isNativePlatform?: () => boolean } }).Capacitor?.isNativePlatform?.()
    || window.matchMedia("(display-mode: standalone)").matches
    || new URLSearchParams(window.location.search).get("app") === "1";
  if (appMode && localStorage.getItem("mploy-theme") === "dark") document.documentElement.classList.add("dark");
  else document.documentElement.classList.remove("dark");
} catch { /* ignore */ }
initNativeShell();
registerServiceWorker();

createRoot(document.getElementById("root")!).render(<App />);
