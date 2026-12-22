# M-Ploy App — Android APK + PWA

M-Ploy ships as:

1. **Android APK** (Capacitor shell around the built web app, bundled assets)
   - Package ID: `com.mploy.app`, app name **M-Ploy App**
   - Version 1.4.2 (versionCode 11), minSdk 24 (Android 7.0+), targetSdk 35
   - Permissions: `INTERNET` + `POST_NOTIFICATIONS` (opt-in reminders). No cleartext traffic, `allowBackup=false`.
   - Download: https://www.go-mploy.com/download/mploy.apk
     (Vercel rewrite → Supabase Storage bucket `app-downloads`, file
     `mploy-1.4.2.apk`; release metadata incl. SHA-256 in `release.json`
     in the same bucket, shown on https://www.go-mploy.com/download)
   - App links: `https://www.go-mploy.com/...` opens in the app, verified
     via `public/.well-known/assetlinks.json`.
   - External links (Paystack, WhatsApp, socials) open in the system browser.
2. **PWA** for every other device (iPhone/iPad, Windows, Mac, Android):
   `public/manifest.webmanifest` (name/short_name "M-Ploy App", standalone),
   `public/sw.js` service worker (app-shell precache, cache-first static
   assets, network-first navigations, network-only for Supabase/Paystack/
   Google so auth, payments and the Kids PIN gate are never cached),
   install prompts on `/download` and the dismissible site banner.

## Signing — READ THIS

The release keystore lives **outside the repo** at
`~/workspace/mploy-signing/mploy-release.keystore`, with its password in
`~/workspace/mploy-signing/keystore.properties` (chmod 600). It is never
committed (`.gitignore` blocks `*.keystore`, `*.jks`, `keystore.properties`).

**Back up the keystore + password somewhere safe (password manager / offline
copy).** Android only accepts updates signed with the same key: if this
keystore is lost, existing installs cannot be updated and a Play Store
listing under this identity cannot be maintained.

Certificate SHA-256 fingerprint:
`94:24:40:A0:37:E7:41:B7:99:D9:73:C3:B6:6A:E1:26:12:17:47:72:1C:AC:7B:59:EA:43:C5:DB:7B:68:A8:D5`
(matches `public/.well-known/assetlinks.json`).

## Rebuilding

```bash
npm run build          # generates icons (prebuild) + builds web assets
npx cap sync android   # copies web assets + plugins into android/
cd android && ./gradlew assembleRelease
# APK: android/app/build/outputs/apk/release/app-release.apk
```

Icons/splash are generated at build time from `src/assets/mploy-logo.png`
by `scripts/generate-app-icons.mjs` (binary files are not committed).

To publish a new version: bump `versionCode`/`versionName` in
`android/app/build.gradle` and `APP_VERSION` in `src/lib/app-download.ts`,
rebuild, upload the APK + updated `release.json` (version, sizeBytes,
sha256) to the Supabase `app-downloads` bucket, and update the Vercel
rewrite filename in `vercel.json` if the APK filename changes.

## Play Store / iOS

Not submitted. Play Store submission needs a developer account, store
listing, privacy policy URL (already live) and an AAB build
(`./gradlew bundleRelease`) signed with the same keystore. The iOS native
app needs a Mac + Apple Developer account; until then iOS users install
the PWA via Safari → Share → Add to Home Screen (documented on /download).

## App shell (v1.1.0+)

Installed app (APK + standalone PWA) gets native chrome the website does
not: top app bar (logo, refresh, notification bell with unread badge,
profile), bottom tab bar (Home / Jobs / Academy / Coach / More, safe-area
insets, haptics), offline banner, and website Navbar/Footer hidden.
Hidden on Kids/Admin/auth flows. Routes: `/app/more`, `/app/settings`
(notification toggles persisted locally, dark mode, cache clear, update
check, share, sign out), `/app/notifications` (in-app inbox: app updates
from release.json + published events; no per-user table yet).

Updates: native app compares its version with `release.json` and banners
a download link; PWA prompts refresh when a new service worker installs.

Notifications: opt-in local reminders via Capacitor LocalNotifications
(Academy daily 09:00, events Mondays 09:00; tap deep-links in-app).
Remote push is scaffolded (`@capacitor/push-notifications`) but NOT live:
it needs a Firebase project — `google-services.json` in `android/app/`
plus a server sender. Settings states this honestly.

## v1.2.0

App home (greeting, quick actions, featured Kids + Marketplace, latest jobs/events), Kids/Marketplace first-class in More, Kids exit returns to app More, seller dashboard entry, and Contact the developers card (Brian Olela, CTO — call/WhatsApp +254 793 264 418, info@go-mploy.com, Mon–Fri 8–5 EAT) in Home/More/Settings/About. Includes the v1.1.1 Coach close fix.

State persistence: theme, notification prefs, last route (never auth/admin/kids), scroll positions, jobs/shop filters, Coach history (50 msgs, text only), CV draft autosave, Academy progress, notification read state — all on-device localStorage surviving app kill; account/kids/listings data in Supabase re-fetched on launch. Kids active learner stays session-only by design (PIN gate on re-entry).

## v1.2.1

App settings stay in the app (`/app/settings`, `/app/more`,
`/app/notifications` redirect to website equivalents in a browser;
`/settings` resolves per surface; website Profile Settings unchanged).
App home trimmed to greeting, quick actions, featured Kids/Marketplace and
brief jobs/events — full details and Contact the developers live in More.
Normal-size social icons (20px glyph, 44px target, verified Be The Leader
partner accounts only) in website footer/contact and developer card.

## v1.2.2

App home spacing: AppShell renders before Routes (welcome no longer
under the fixed top bar), roomier top bar/home, cookie banner clears
tab bar.

## v1.3.0

Detailed information-packed scrollable app home: welcome + platform stats, 8 quick actions, featured Kids/Marketplace, latest 5 jobs, Academy progress + certificate goal, CV builder promo, upcoming events, pricing tiers, book banner, FAQ teaser, Contact the developers + social, share/download. Top-bar spacing from v1.2.2 preserved.

## v1.3.1

Share app via native share sheet / copy link / WhatsApp / QR code (Home, Download page, Settings) and Linked devices section in Settings: this-device card, QR/link steps to install + sign in on another device, honest note that other sessions cannot be listed/revoked client-side. Deep links via go-mploy.com/download + assetlinks unchanged.

## v1.4.0

Biometric app lock: WebAuthn platform authenticator (fingerprint/face) where supported + salted-hash app PIN fallback, locks on open and after 1 min background; Kids PIN separate. Authenticator-app TOTP 2FA via Supabase MFA in Settings (server-side). Manifest declares USE_BIOMETRIC/USE_FINGERPRINT for native builds. Honest limit: biometric lock is device-level, not server 2FA; WebView biometric exposure varies by device — PIN always works.

## v1.4.1

Animated introductive app-home hero ("Stop Searching. Start Getting Hired." word reveal + gold gradient sweep, reduced-motion safe, mobile-light); detailed scroll sections remain below it. Contact the developers card moved from Home to the More tab (navigation + contact exception); no duplicate on Home.
