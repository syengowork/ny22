#!/usr/bin/env node
/**
 * Generates Next.js App Router favicons directly from public/logo.svg:
 *  - src/app/icon.svg        (64x64 crisp vector favicon for Chrome, Edge, Firefox)
 *  - src/app/icon.png        (96x96 PNG for Safari & Google Search — if `sharp` is available)
 *  - src/app/apple-icon.png  (180x180 iOS home screen icon — if `sharp` is available)
 * Also removes any boilerplate src/app/favicon.ico that would override the new icon.
 */

import fs from "node:fs";
import path from "node:path";

const ROOT = process.cwd();
const LOGO_PATH = path.join(ROOT, "public", "logo.svg");
const APP_DIR = path.join(ROOT, "src", "app");

if (!fs.existsSync(LOGO_PATH)) {
  console.error(`Missing logo file: ${LOGO_PATH}`);
  process.exit(1);
}

const rawSvg = fs.readFileSync(LOGO_PATH, "utf8");

// Strip XML declaration / DOCTYPE so the SVG can be cleanly nested
const cleaned = rawSvg
  .replace(/<\?xml[\s\S]*?\?>/gi, "")
  .replace(/<!DOCTYPE[\s\S]*?>/gi, "")
  .trim();

const openTagMatch = cleaned.match(/<svg\b([^>]*)>/i);
if (!openTagMatch) {
  console.error("public/logo.svg does not contain a valid <svg> element.");
  process.exit(1);
}

const attrs = openTagMatch[1];
const innerContent = cleaned
  .slice(openTagMatch.index + openTagMatch[0].length)
  .replace(/<\/svg>\s*$/i, "")
  .trim();

// Extract viewBox or fall back to width/height attributes
let viewBox = attrs.match(/\bviewBox=["']([^"']+)["']/i)?.[1]?.trim();
if (!viewBox) {
  const w = Number.parseFloat(attrs.match(/\bwidth=["']([\d.]+)/i)?.[1] ?? "112");
  const h = Number.parseFloat(attrs.match(/\bheight=["']([\d.]+)/i)?.[1] ?? "42");
  viewBox = `0 0 ${w} ${h}`;
}

function buildFramedFaviconSvg({ size, radius, padding, includeBorder }) {
  const innerSize = size - padding * 2;
  const borderRect = includeBorder
    ? `<rect x="1" y="1" width="${size - 2}" height="${size - 2}" rx="${Math.max(0, radius - 1)}" fill="none" stroke="#ffffff" stroke-opacity="0.16" stroke-width="1.5"/>`
    : "";

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}" color="#ffffff">
  <rect width="${size}" height="${size}" rx="${radius}" fill="#0a0a0c"/>
  ${borderRect}
  <svg x="${padding}" y="${padding}" width="${innerSize}" height="${innerSize}" viewBox="${viewBox}" preserveAspectRatio="xMidYMid meet">
    ${innerContent}
  </svg>
</svg>
`;
}

// 1. Write vector favicon (src/app/icon.svg)
const svgFavicon = buildFramedFaviconSvg({
  size: 64,
  radius: 14,
  padding: 6,
  includeBorder: true,
});
fs.writeFileSync(path.join(APP_DIR, "icon.svg"), svgFavicon, "utf8");
console.log("[OK] Generated src/app/icon.svg");

// 2. Remove stale default src/app/favicon.ico if present
const legacyIco = path.join(APP_DIR, "favicon.ico");
if (fs.existsSync(legacyIco)) {
  fs.unlinkSync(legacyIco);
  console.log("[OK] Removed legacy src/app/favicon.ico");
}

// 3. Optionally rasterize PNG & Apple Touch icons via sharp (included in many Next.js setups)
try {
  const { default: sharp } = await import("sharp");

  const pngSourceSvg = buildFramedFaviconSvg({
    size: 512,
    radius: 112,
    padding: 48,
    includeBorder: true,
  });

  await sharp(Buffer.from(pngSourceSvg))
    .resize(96, 96)
    .png({ compressionLevel: 9 })
    .toFile(path.join(APP_DIR, "icon.png"));
  console.log("[OK] Generated src/app/icon.png (96x96)");

  // Apple iOS applies its own squircle mask, so use full-bleed Obsidian square
  const appleSourceSvg = buildFramedFaviconSvg({
    size: 512,
    radius: 0,
    padding: 56,
    includeBorder: false,
  });

  await sharp(Buffer.from(appleSourceSvg))
    .resize(180, 180)
    .png({ compressionLevel: 9 })
    .toFile(path.join(APP_DIR, "apple-icon.png"));
  console.log("[OK] Generated src/app/apple-icon.png (180x180)");
} catch {
  console.log(
    "[INFO] `sharp` not installed — src/app/icon.svg is active. For Safari/iOS PNG icons too, run: npm i -D sharp && node scripts/generate-favicons.mjs"
  );
}