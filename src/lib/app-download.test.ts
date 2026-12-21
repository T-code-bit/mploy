import { describe, expect, it } from "vitest";
import { APK_DOWNLOAD_URL, APP_PACKAGE_ID, formatBytes } from "./app-download";
import { detectPlatform } from "./pwa";

describe("app download metadata", () => {
  it("points at the official go-mploy.com APK URL", () => {
    expect(APK_DOWNLOAD_URL).toBe("https://www.go-mploy.com/download/mploy.apk");
    expect(APP_PACKAGE_ID).toBe("com.mploy.app");
  });

  it("formats file sizes in MB", () => {
    expect(formatBytes(10 * 1024 * 1024)).toBe("10.0 MB");
    expect(formatBytes(0)).toBe("—");
  });

  it("detects a platform string", () => {
    expect(["android", "ios", "windows", "mac", "other"]).toContain(detectPlatform());
  });
});
