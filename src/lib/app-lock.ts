/**
 * Biometric app lock (device-level, honest scope):
 * - Fingerprint/face via WebAuthn platform authenticator where the
 *   device/browser supports it (installed PWA + modern Android Chrome;
 *   Capacitor WebView support varies by device).
 * - Fallback app PIN, stored only as a salted SHA-256 hash on-device.
 * - This locks the app on THIS device. It is NOT server 2FA — account
 *   two-factor is the separate Supabase TOTP enrollment in Settings.
 * - Kids parent PIN is completely separate and unchanged.
 */
const KEY = "mploy-app-lock-v1";
export interface AppLockConfig { enabled: boolean; pinHash: string; salt: string; credentialId?: string }

export const loadAppLock = (): AppLockConfig | null => {
  try {
    const raw = localStorage.getItem(KEY);
    return raw ? (JSON.parse(raw) as AppLockConfig) : null;
  } catch { return null; }
};
export const saveAppLock = (c: AppLockConfig | null) => {
  try {
    if (c) localStorage.setItem(KEY, JSON.stringify(c));
    else localStorage.removeItem(KEY);
  } catch { /* ignore */ }
};

const hex = (buf: ArrayBuffer) => [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("");
export const hashPin = async (pin: string, salt: string) =>
  hex(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(`${salt}:${pin}`)));
export const newSalt = () => hex(crypto.getRandomValues(new Uint8Array(16)).buffer as ArrayBuffer);

export const biometricsSupported = async (): Promise<boolean> => {
  try {
    return typeof window !== "undefined" && !!window.PublicKeyCredential &&
      (await PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable());
  } catch { return false; }
};

const b64 = (buf: ArrayBuffer) => btoa(String.fromCharCode(...new Uint8Array(buf)))
  .replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
const unb64 = (s: string) => Uint8Array.from(atob(s.replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0));

/** Register this device's fingerprint/face. Returns credential id or null. */
export const registerBiometric = async (userLabel: string): Promise<string | null> => {
  if (!(await biometricsSupported())) return null;
  try {
    const cred = (await navigator.credentials.create({
      publicKey: {
        challenge: crypto.getRandomValues(new Uint8Array(32)),
        rp: { name: "M-Ploy App", id: window.location.hostname },
        user: { id: crypto.getRandomValues(new Uint8Array(16)), name: userLabel, displayName: userLabel },
        pubKeyCredParams: [{ type: "public-key", alg: -7 }, { type: "public-key", alg: -257 }],
        authenticatorSelection: { authenticatorAttachment: "platform", userVerification: "required", residentKey: "preferred" },
        timeout: 60000,
      },
    })) as PublicKeyCredential | null;
    return cred ? b64(cred.rawId) : null;
  } catch { return null; }
};

/** Prompt fingerprint/face to unlock. */
export const verifyBiometric = async (credentialId: string): Promise<boolean> => {
  try {
    const assertion = await navigator.credentials.get({
      publicKey: {
        challenge: crypto.getRandomValues(new Uint8Array(32)),
        rpId: window.location.hostname,
        allowCredentials: [{ type: "public-key", id: unb64(credentialId) as BufferSource }],
        userVerification: "required",
        timeout: 60000,
      },
    });
    return !!assertion;
  } catch { return false; }
};
