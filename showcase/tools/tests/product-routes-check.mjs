import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { createPrismetServer } from '../../server/server.js';

// A missing route or failure to use the injected service makes this fail without
// contacting any public data provider. The existing portfolio stays on disk.
let calls = 0;
const snapshot = { version: 1, status: 'partial', fetchedAt: '2026-10-04T00:00:00.000Z', metrics: [], groups: [], sources: [] };
const server = createPrismetServer({ debt: { async getSnapshot() { calls++; return snapshot; } } });
await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
const base = `http://127.0.0.1:${server.address().port}`;
try {
  const response = await fetch(`${base}/api/debt`);
  assert.equal(response.status, 200, 'Debt data has a first-class JSON route');
  assert.deepEqual(await response.json(), snapshot);
  assert.equal(calls, 1);
  assert.match(response.headers.get('content-security-policy'), /default-src 'self'/);
  const head = await fetch(`${base}/api/debt`, { method: 'HEAD' });
  assert.equal(head.status, 200);
  assert.equal(await head.text(), '');
  assert.equal(calls, 1, 'HEAD must not trigger an upstream data refresh');
  assert.equal((await fetch(`${base}/api/debt`, { method: 'POST' })).status, 405);
  assert.equal((await fetch(`${base}/api/unrecognized`)).status, 404);
  const shop = await (await fetch(base + '/shop')).text();
  const items = JSON.parse(readFileSync(new URL('../../prismet-site/data/shop.json', import.meta.url)));
  assert.ok(items.length);
  for (const alias of ['/products', '/products/']) assert.equal(await (await fetch(base + alias)).text(), shop);
  for (const {id, url, price} of items) {
    const path = '/products/' + id;
    assert.ok(shop.includes('href="' + path + '"'), id + ' needs a link from the shop');
    const page = await fetch(base + path);
    assert.equal(page.status, 200, path);
    const html = await page.text();
    assert.ok(html.includes('href="https://prismet.xyz' + path + '"'), id + ' needs a canonical URL');
    assert.ok(html.includes('href="' + url + '"') && html.includes(price), id + ' needs the store destination and price');
    assert.equal(await (await fetch(base + path + '/')).text(), html);
    assert.doesNotMatch(html, /\/dashboard\/|(?:localhost|127\.0\.0\.1):8786|data-edit=/);
  }
  assert.equal((await fetch(base + '/products/not-a-published-item')).status, 404);
  for (const [slug, id] of [['littlebigville','6840604060'], ['settlers-creed','6829396529']]) {
    const html = await (await fetch(base + '/products/' + slug)).text();
    assert.ok(html.includes('href="https://gtrktscrb.itch.io/' + slug + '"'), slug + ' offers its itch.io edition');
    assert.ok(html.includes('href="https://apps.apple.com/us/app/' + slug + '/id' + id + '"'), slug + ' offers the correct Apple edition');
  }
  const bonfire = await (await fetch(base + '/products/bonfire')).text();
  const apple = 'https://apps.apple.com/us/app/bonfire-creative-studio/id6829991855';
  assert.ok(shop.includes('href="/products/bonfire"') && shop.includes('href="' + apple + '"'));
  assert.ok(bonfire.includes('href="' + apple + '"') && bonfire.includes('$25.99'));
  assert.match(bonfire, /Buy on the App Store/);
  assert.doesNotMatch(bonfire, /itch\.io|\bMac\b/);
  for (const file of ['bonfire-home.webp', 'bonfire-animate.webp']) {
    const path = '/shop/media/' + file;
    assert.ok(bonfire.includes('src="' + path + '"'));
    const image = await fetch(base + path, { method: 'HEAD' });
    assert.equal(image.status, 200);
    assert.equal(image.headers.get('content-type'), 'image/webp');
  }
  for (const path of ['/bonfire', '/bonfire/', '/bonfire/index.html']) {
    const redirect = await fetch(base + path);
    assert.equal(redirect.status, 200, path);
    assert.match(await redirect.text(), /http-equiv="refresh" content="0; url=\/products\/bonfire"/);
  }
  for (const path of ['/bonfire/support', '/bonfire/privacy']) {
    assert.ok(bonfire.includes('href="' + path + '"'));
    const original = await fetch(base + path + '.html');
    assert.equal(original.status, 200, path + '.html');
    const html = await original.text();
    assert.match(html, /support@prismet\.xyz/);
    assert.doesNotMatch(html, /@pm\.me/);
    assert.ok(html.includes('href="/products/bonfire"'));
    for (const route of [path, path + '/']) {
      const page = await fetch(base + route);
      assert.equal(page.status, 200, route);
      assert.equal(await page.text(), html, route);
      const head = await fetch(base + route, { method: 'HEAD' });
      assert.equal(head.status, 200, route);
      assert.match(head.headers.get('content-type'), /text\/html/);
      assert.equal(await head.text(), '');
    }
  }
  for (const route of ['/arcade', '/arcade/', '/arcade/2048', '/arcade/minesweeper', '/arcade/lights-out', ...['wordle','rubiks-cube','snake','sudoku','sliding-15','nonogram','chess','reversi','checkers','connect-four','gomoku','sea-battle','solitaire','spider','crazy-8','catan','brick-bench'].map(id=>`/arcade/${id}`), '/tools', '/tools/', '/bayzyl', '/bayzyl/']) {
    const page = await fetch(base + route);
    assert.equal(page.status, 200, `${route} has a static destination`);
    assert.match(page.headers.get('content-type'), /text\/html/);
    assert.match(await page.text(), /Prismet/);
  }
  for (const route of ['/shorepact', '/shorepact/', '/shorepact/privacy', '/shorepact/support']) {
    const page = await fetch(base + route);
    assert.equal(page.status, 200, `${route} has a static destination`);
    assert.match(page.headers.get('content-type'), /text\/html/);
    const html = await page.text();
    assert.match(html, /Settlers Creed/);
    assert.match(html, /rel="icon"[^>]+settlers-creed-icon-64\.png/);
  }
  assert.equal((await fetch(base + '/shorepact/legal.css')).status, 200, 'Shorepact pages load their stylesheet');
  const association = await fetch(base + '/.well-known/apple-app-site-association');
  assert.equal(association.status, 200);
  assert.match(association.headers.get('content-type'), /application\/json/);
  assert.equal((await association.json()).applinks.details.length > 0, true);
  const config = await fetch(base + '/api/arcade/config');
  assert.equal(config.status, 200);
  assert.equal((await config.json()).appStoreUrl, 'https://apps.apple.com/us/app/kaleidescope/id6785993194');
  assert.equal(config.headers.get('cache-control'), 'no-store');
  assert.equal((await fetch(base + '/api/arcade/unknown')).status, 404);
  console.log('✓ product-routes: debt, Arcade, tools, Bayzyl, association JSON, API headers and method boundaries');
} finally {
  server.closeAllConnections();
  await new Promise((resolve) => server.close(resolve));
}

// Run the HTTP, probe-filter and daily service regressions in the release gate.
execFileSync(process.execPath, ['--test',
  fileURLToPath(new URL('../../server/test/page-views.test.js', import.meta.url)),
  fileURLToPath(new URL('../../server/test/wordle-daily.test.js', import.meta.url)),
  fileURLToPath(new URL('../../server/test/wordle-routes.test.js', import.meta.url)),
], { stdio: 'inherit' });

// Check the separately hosted Shorepact room and invitation routes in the release gate.
execFileSync(process.execPath, [fileURLToPath(new URL('./shorepact-rooms-check.mjs', import.meta.url))], {stdio:'inherit'});
