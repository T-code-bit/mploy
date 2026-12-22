import { Capacitor } from "@capacitor/core";

export const APP_VERSION = "1.4.4";
export const APP_VERSION_CODE = 13;
export const APP_PACKAGE_ID = "com.mploy.app";
export const APP_MIN_ANDROID = "Android 7.0 (API 24) or newer";
export const APK_DOWNLOAD_PATH = "/download/mploy.apk";
export const APK_DOWNLOAD_URL = `https://www.go-mploy.com${APK_DOWNLOAD_PATH}`;
export const APP_RELEASE_METADATA_URL =
  "https://nlfokrpapmzgazcwfgcp.supabase.co/storage/v1/object/public/app-downloads/release.json";

export interface AppReleaseMetadata {
  version: string;
  versionCode: number;
  packageId: string;
  fileName: string;
  sizeBytes: number;
  sha256: string;
  minAndroid: string;
  releasedAt: string;
}

export const isNativeApp = (): boolean => {
  try {
    return Capacitor.isNativePlatform();
  } catch {
    return false;
  }
};

export const isAndroidWeb = (): boolean =>
  typeof navigator !== "undefined" && /Android/i.test(navigator.userAgent) && !isNativeApp();

export const formatBytes = (bytes: number): string => {
  if (!Number.isFinite(bytes) || bytes <= 0) return "—";
  const mb = bytes / (1024 * 1024);
  return `${mb.toFixed(1)} MB`;
};

export const fetchAppReleaseMetadata = async (): Promise<AppReleaseMetadata | null> => {
  try {
    const response = await fetch(`${APP_RELEASE_METADATA_URL}?t=${Date.now()}`, { cache: "no-store", signal: AbortSignal.timeout(5000) });
    if (!response.ok) return null;
    const data = (await response.json()) as Partial<AppReleaseMetadata>;
    if (typeof data.version !== "string" || typeof data.sha256 !== "string") return null;
    return data as AppReleaseMetadata;
  } catch {
    return null;
  }
};
