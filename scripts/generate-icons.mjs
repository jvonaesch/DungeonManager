// Renders the PNG app icons in public/icons/, the desktop app icons in desktop/icons/ and the Android launcher icons
// in android/app/src/main/res/ from public/favicon.svg.
// See docs/setup/PWA and Release.md#App icons, docs/setup/Desktop App.md#Icons and docs/setup/Android App.md#Icons
// Needs a Chromium for Playwright, which is NOT a project dependency: run it with
//   npx -y -p playwright node scripts/generate-icons.mjs
// (install a browser first with `npx -y playwright install chromium` if you have none).
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import playwright from 'playwright';
import { packIcns, packIco } from './iconFormats.mjs';

const { chromium } = playwright;

const BACKGROUND = '#151a22'; // --color-bg (dark), also the manifest background_color
const svg = await readFile(new URL('../public/favicon.svg', import.meta.url), 'utf8');
const icons = [
  // [file, size, share of the canvas the logo fills, background]
  ['icon-192.png', 192, 1, null],
  ['icon-512.png', 512, 1, null],
  // Maskable icons are cropped to a circle or squircle: keep the logo inside the 80 % safe zone.
  ['maskable-512.png', 512, 0.68, BACKGROUND],
  ['apple-touch-icon-180.png', 180, 0.78, BACKGROUND],
];

const browser = await chromium.launch();
const page = await browser.newPage();

/** Renders the logo on a square canvas and returns the PNG (or writes it to `path`). */
async function render(size, scale = 1, background = null, path = undefined, round = false) {
  await page.setViewportSize({ width: size, height: size });
  const logo = Math.round(size * scale);
  await page.setContent(
    `<html><body style="margin:0;width:${size}px;height:${size}px;background:transparent">
      <div style="display:grid;place-items:center;width:100%;height:100%;border-radius:${round ? '50%' : '0'};background:${background ?? 'transparent'}">
        <div style="width:${logo}px;height:${logo}px">${svg.replace('<svg ', '<svg width="100%" height="100%" ')}</div>
      </div>
    </body></html>`,
  );
  return page.screenshot({ path, omitBackground: !background || round });
}

for (const [file, size, scale, background] of icons) {
  await render(size, scale, background, new URL(`../public/icons/${file}`, import.meta.url).pathname);
  console.log(`public/icons/${file}`);
}

// Desktop app (Electron): Windows .ico and macOS .icns with several sizes, transparent background.
const desktopDir = new URL('../desktop/icons/', import.meta.url);
await mkdir(desktopDir, { recursive: true });
const pngs = async (sizes) => {
  const out = [];
  for (const size of sizes) out.push([size, await render(size)]); // one at a time: they share the page
  return out;
};
await writeFile(new URL('icon.ico', desktopDir), packIco(await pngs([16, 24, 32, 48, 64, 128, 256])));
await writeFile(new URL('icon.icns', desktopDir), packIcns(await pngs([16, 32, 64, 128, 256, 512, 1024])));
await writeFile(new URL('icon.png', desktopDir), await render(512));
console.log('desktop/icons/icon.ico, icon.icns, icon.png');

// Android app: legacy square and round launcher icons (48 dp) and the adaptive icon's foreground layer (108 dp, of
// which launchers show the middle 72 dp or less; the background colour is in values/ic_launcher_background.xml).
const densities = { mdpi: 1, hdpi: 1.5, xhdpi: 2, xxhdpi: 3, xxxhdpi: 4 };
for (const [density, factor] of Object.entries(densities)) {
  const dir = new URL(`../android/app/src/main/res/mipmap-${density}/`, import.meta.url);
  await mkdir(dir, { recursive: true });
  const legacy = Math.round(48 * factor);
  await render(legacy, 0.78, BACKGROUND, new URL('ic_launcher.png', dir).pathname);
  await render(legacy, 0.72, BACKGROUND, new URL('ic_launcher_round.png', dir).pathname, true);
  await render(Math.round(108 * factor), 0.5, null, new URL('ic_launcher_foreground.png', dir).pathname);
}
console.log('android/app/src/main/res/mipmap-*/ic_launcher*.png');
await browser.close();
