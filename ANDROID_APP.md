# M-Ploy App — Android APK + PWA

M-Ploy ships as:

1. **Android APK** (Capacitor shell around the built web app, bundled assets)
   - Package ID: `com.mploy.app`, app name **M-Ploy App**
   - Version 1.0.0 (versionCode 1), minSdk 24 (Android 7.0+), targetSdk 35
   - Permissions: `INTERNET` only. No cleartext traffic, `allowBackup=false`.
   - Download: https://www.go-mploy.com/download/mploy.apk
     (Vercel rewrite → Supabase Storage bucket `app-downloads`, file
     `mploy-1.0.0.apk`; release metadata incl. SHA-256 in `release.json`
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
