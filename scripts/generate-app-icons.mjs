#!/usr/bin/env node
/**
 * Generates all app icons (PWA + Android launcher/splash) from the existing
 * M-Ploy logo asset. Binary icons are generated at build time rather than
 * committed, so the repo stays text-only.
 *
 * Usage: node scripts/generate-app-icons.mjs
 * Outputs:
 *   public/icons/icon-{192,512}.png, icon-maskable-512.png,
 *   apple-touch-icon.png (180), favicon-64.png
 *   android/app/src/main/res/mipmap-XXX/ic_launcher{,_round,_foreground}.png
 *   android/app/src/main/res/drawable-XXX/splash.png
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { PNG } from "pngjs";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const logo = PNG.sync.read(readFileSync(join(root, "src/assets/mploy-logo.png")));

// Crop to the emblem (non-transparent bounding box).
let minX = logo.width, minY = logo.height, maxX = 0, maxY = 0;
for (let y = 0; y < logo.height; y++) {
  for (let x = 0; x < logo.width; x++) {
    if (logo.data[(y * logo.width + x) * 4 + 3] > 16) {
      if (x < minX) minX = x;
      if (y < minY) minY = y;
      if (x > maxX) maxX = x;
      if (y > maxY) maxY = y;
    }
  }
}
const emblem = { x: minX, y: minY, w: maxX - minX + 1, h: maxY - minY + 1 };

function sampleBilinear(src, sx, sy) {
  const x0 = Math.max(0, Math.min(src.width - 1, Math.floor(sx)));
  const y0 = Math.max(0, Math.min(src.height - 1, Math.floor(sy)));
  const x1 = Math.min(src.width - 1, x0 + 1);
  const y1 = Math.min(src.height - 1, y0 + 1);
  const fx = sx - x0, fy = sy - y0;
  const out = [0, 0, 0, 0];
  for (let c = 0; c < 4; c++) {
    const top = src.data[(y0 * src.width + x0) * 4 + c] * (1 - fx) + src.data[(y0 * src.width + x1) * 4 + c] * fx;
    const bot = src.data[(y1 * src.width + x0) * 4 + c] * (1 - fx) + src.data[(y1 * src.width + x1) * 4 + c] * fx;
    out[c] = top * (1 - fy) + bot * fy;
  }
  return out;
}

/**
 * Render the emblem centred on a canvas. `fill` is the fraction of the
 * smaller canvas side the emblem should occupy (maskable icons keep the
 * emblem inside the ~62% safe zone).
 */
function render(width, height, { fill = 0.72, background = [255, 255, 255, 255], round = false } = {}) {
  const png = new PNG({ width, height });
  const scale = (Math.min(width, height) * fill) / Math.max(emblem.w, emblem.h);
  const drawW = emblem.w * scale, drawH = emblem.h * scale;
  const ox = (width - drawW) / 2, oy = (height - drawH) / 2;
  const cx = width / 2, cy = height / 2, radius = Math.min(width, height) / 2;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const i = (y * width + x) * 4;
      let [r, g, b, a] = background;
      if (round && Math.hypot(x - cx + 0.5, y - cy + 0.5) > radius) a = 0;
      if (x >= ox && x < ox + drawW && y >= oy && y < oy + drawH) {
        const [sr, sg, sb, sa] = sampleBilinear(
          logo,
          emblem.x + ((x - ox) / drawW) * emblem.w,
          emblem.y + ((y - oy) / drawH) * emblem.h,
        );
        const alpha = sa / 255;
        r = sr * alpha + r * (1 - alpha);
        g = sg * alpha + g * (1 - alpha);
        b = sb * alpha + b * (1 - alpha);
        a = Math.max(a, sa);
      }
      png.data[i] = r; png.data[i + 1] = g; png.data[i + 2] = b; png.data[i + 3] = a;
    }
  }
  return PNG.sync.write(png);
}

function write(relPath, buffer) {
  const abs = join(root, relPath);
  mkdirSync(dirname(abs), { recursive: true });
  writeFileSync(abs, buffer);
}

// PWA / web icons
write("public/icons/icon-192.png", render(192, 192));
write("public/icons/icon-512.png", render(512, 512));
write("public/icons/icon-maskable-512.png", render(512, 512, { fill: 0.58 }));
write("public/icons/apple-touch-icon.png", render(180, 180));
write("public/icons/favicon-64.png", render(64, 64, { fill: 0.82 }));

// Android launcher + splash (only when the android project exists)
if (existsSync(join(root, "android/app/src/main/res"))) {
  const densities = { mdpi: 48, hdpi: 72, xhdpi: 96, xxhdpi: 144, xxxhdpi: 192 };
  for (const [density, size] of Object.entries(densities)) {
    write(`android/app/src/main/res/mipmap-${density}/ic_launcher.png`, render(size, size));
    write(`android/app/src/main/res/mipmap-${density}/ic_launcher_round.png`, render(size, size, { round: true }));
    const fg = Math.round((size * 108) / 48);
    write(
      `android/app/src/main/res/mipmap-${density}/ic_launcher_foreground.png`,
      render(fg, fg, { fill: 0.58, background: [0, 0, 0, 0] }),
    );
  }
  const splashes = {
    "drawable-port-mdpi": [320, 480], "drawable-port-hdpi": [480, 800],
    "drawable-port-xhdpi": [720, 1280], "drawable-port-xxhdpi": [960, 1600],
    "drawable-port-xxxhdpi": [1280, 1920], "drawable-land-mdpi": [480, 320],
    "drawable-land-hdpi": [800, 480], "drawable-land-xhdpi": [1280, 720],
    "drawable-land-xxhdpi": [1600, 960], "drawable-land-xxxhdpi": [1920, 1280],
  };
  for (const [dir, [w, h]] of Object.entries(splashes)) {
    write(`android/app/src/main/res/${dir}/splash.png`, render(w, h, { fill: 0.5 }));
  }
}

console.log("App icons generated (PWA + Android).");
