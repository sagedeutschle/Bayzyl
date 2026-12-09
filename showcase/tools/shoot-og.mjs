// Rebuild Prismet's 1200 × 630 share image from the same castle, wizard prism and face as the portfolio.
// Run node showcase/tools/shoot-og.mjs, then node showcase/prismet-site/build.mjs to include the card.
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

const { chromium } = await import('playwright').catch(() =>
  import(process.env.PLAYWRIGHT_MJS || '/opt/node22/lib/node_modules/playwright/index.mjs'));
const file = (path) => new URL(path, import.meta.url);
const asset = async (path, type) => 'data:' + type + ';base64,' + (await readFile(file(path))).toString('base64');
const [hall, relic, font, data] = await Promise.all([
  asset('../prismet-site/pages/art/castle-hall.webp', 'image/webp'),
  asset('../prismet-site/pages/art/prism-relic.svg', 'image/svg+xml'),
  asset('../assets/fonts/Marcellus.woff2', 'font/woff2'),
  readFile(file('../prismet-site/data/projects.json'), 'utf8'),
]);
const output = fileURLToPath(file('../assets/og/entrance.jpg'));
const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH || '/opt/pw-browsers/chromium-1194/chrome-linux/chrome' });
try {
  const page = await browser.newPage({ viewport: { width: 1200, height: 630 }, deviceScaleFactor: 1 });
  // Keep the mark, name and copy within the center square used by compact link previews.
  await page.setContent(`<!doctype html><meta charset="utf-8"><style>
    @font-face { font-family: Marcellus; src: url("${font}") format("woff2"); }
    * { box-sizing: border-box; }
    body { margin: 0; background: #18171d; color: #f3f1f6; font-family: Marcellus, Georgia, serif; text-align: center; }
    .hall { position: fixed; inset: 0; width: 100%; height: 100%; object-fit: fill; image-rendering: pixelated; }
    main { position: relative; height: 100vh; display: flex; align-items: center; justify-content: center; flex-direction: column; }
    .relic { width: 420px; height: 280px; object-fit: contain; }
    .brand { margin: 7px 0 2px; font-size: 29px; color: #d4c9f1; }
    h1 { margin: 0; font-size: 83px; font-weight: 400; line-height: 1.17; letter-spacing: -.04em; }
    .caption { margin: 12px 0 32px; font-size: 28px; line-height: 1.38; color: #d8d6df; }
  </style><img class="hall" src="${hall}" alt=""><main><img class="relic" src="${relic}" alt="">
    <p class="brand">Prismet</p><h1></h1><p class="caption">Games for iPhone, Mac and the browser.<br>Mac tools. Minecraft plugins.</p>
  </main>`);
  await page.locator('h1').evaluate((el, name) => { el.textContent = name; }, JSON.parse(data).owner.name);
  await page.evaluate(async () => {
    await document.fonts.ready;
    await Promise.all(Array.from(document.images, (image) => image.decode()));
  });
  await page.screenshot({ path: output, type: 'jpeg', quality: 90 });
  console.log('wrote', output);
} finally {
  await browser.close();
}
