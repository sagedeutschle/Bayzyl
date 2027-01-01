// Render contracts for native screenshot galleries. No browser or network required.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join, dirname } from 'node:path';
import { withPublicLinks } from '../../prismet-site/pages/lib/public-links.js';
import { renderSite } from '../../prismet-site/pages/lib/render.js';
import { loadSite, loadWork } from '../../prismet-site/content.mjs';
const siteRoot = join(dirname(fileURLToPath(import.meta.url)), '../../prismet-site');
const original = JSON.parse(readFileSync(join(siteRoot, 'data/projects.json')));
const data = withPublicLinks(original);
const manifest = JSON.parse(readFileSync(join(siteRoot, 'dist/edit/assets.json')));
const assets = {
  has: (path) => path in manifest.files,
  size: (path) => ({ w: manifest.files[path]?.[0] || 0, h: manifest.files[path]?.[1] || 0 }),
  url: (path) => path ? `${path}?v=${manifest.files[path][2]}` : null,
};
const options = { data, site: loadSite(), work: Object.fromEntries(data.projects.map((p) => [p.slug, loadWork(p.slug)])), assets, urls: { css: 'site.css', js: 'site.js', og: 'https://prismet.xyz/assets/og.jpg' } };
const live = renderSite(options), home = live.pages.get('index.html');
let checks = 0;
const check = (ok, message) => { assert.ok(ok, message); checks++; };
const galleries = (html) => [...html.matchAll(/<ol class="gallery-track"[\s\S]*?<\/ol>/g)].map((m) => m[0]);
const links = (html) => [...html.matchAll(/<a class="gallery-image" href="([^"]+)"[^>]*>/g)].map((m) => m[1]);
const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const expectedFeatured = ['prismet-app', 'savepoint', 'shorepact', 'bayzyl', 'command-helm-remote', 'third-shift-saints', 'virtual-desktop-for-mac', 'the-helm', 'prismcode', 'the-long-now'];
const expectedPortfolios = { bayzyl: 8, shorepact: 7, savepoint: 3, 'prismet-app': 5, 'the-helm': 8, prismcode: 2, 'the-long-now': 7, 'steam-rewind': 2, 'debt-clock': 2, 'qr-tools': 2, 'command-helm-remote': 5, castra: 1, 'labienus-qlora': 1, 'music-helm': 1, 'third-shift-saints': 2, 'virtual-desktop-for-mac': 3 };
check(JSON.stringify(data.featuredOrder) === JSON.stringify(expectedFeatured), 'the ten principal projects keep their order, most complete first');
check(JSON.stringify(galleries(home).filter((g) => g.includes('id="portfolio-')).map((g) => g.match(/id="portfolio-([^"]+)"/)[1])) === JSON.stringify(expectedFeatured), 'each reviewed principal project has its own homepage gallery');
check(JSON.stringify(data.projects.filter((p) => p.portfolio).map((p) => p.slug).sort()) === JSON.stringify(Object.keys(expectedPortfolios).sort()), 'only the sixteen reviewed projects have curated portfolios');
for (const [slug, count] of Object.entries(expectedPortfolios)) check(data.projects.find((p) => p.slug === slug).portfolio.length === count, `${slug}: reviewed gallery selection retained`);
const minecraftGallery = galleries(home).find((g) => g.includes('id="minecraft-build-gallery"'));
check(!!minecraftGallery && links(minecraftGallery).length === 8, 'eight separately curated Minecraft plate views');
check(data.projects.reduce((n, p) => n + (p.portfolio?.length || 0), 0) === 59, 'fifty-nine curated views including the reviewed app refresh and the two new principal works');
for (const p of data.projects.filter((p) => p.portfolio)) {
  const html = live.pages.get(`work/${p.slug}.html`), gallery = galleries(html)[0];
  check(links(gallery).length === p.portfolio.length, `${p.slug}: entire selected sequence`);
  check(new Set(links(gallery)).size === p.portfolio.length, `${p.slug}: no duplicate slides`);
  for (const shot of p.portfolio) {
    check(links(gallery).includes(`../${assets.url(shot.src)}`), `${p.slug}: full-resolution fallback link`);
    check(gallery.includes(esc(shot.caption)) && gallery.includes(esc(shot.evidence)), `${p.slug}: caption and honest evidence label`);
    check(Object.keys(shot).every((field) => ['src', 'alt', 'caption', 'evidence'].includes(field)), `${p.slug}: no private provenance`);
  }
  check((gallery.match(/loading="lazy"/g) || []).length === p.portfolio.length - 1, `${p.slug}: only first detail slide eager`);
}
// Release and preview evidence must remain distinct in the four refreshed app galleries.
const project = (slug) => data.projects.find((p) => p.slug === slug);
const wording = (slug) => options.work[slug];
check(project('shorepact').portfolio.every((shot) => /^Native (Mac|iPhone) 1\.1 candidate · /.test(shot.evidence)), 'Shorepact scenes identify the 1.1 candidate');
check(/App Store and itch\.io/.test(wording('shorepact').status) && /earlier native 1\.1 candidate/.test(wording('shorepact').summary)
  && live.pages.get('work/shorepact.html').includes('href="https://apps.apple.com/us/app/settlers-creed/id6829396529"'),
  'Settlers Creed links to the released collection and labels the earlier preview');
check(/browser playtest requires an invitation/.test(wording('shorepact').summary) && /three companion games currently stay on one device/.test(wording('shorepact')['story.outcome']), 'Shorepact preserves invite access and original-game-only crossplay scope');
check(project('prismet-app').portfolio.every((shot) => /^Local (Mac|iPhone|browser) design preview · 9 November 2026$/.test(shot.evidence)), 'Arcade newer imagery remains a dated local design preview');
check(/On the App Store/.test(wording('prismet-app').status) && /not a promise that every detail is already in the App Store version/.test(wording('prismet-app').summary), 'Arcade separates the available app from preview imagery');
check(project('command-helm-remote').portfolio.every((shot) => shot.evidence === 'Native iPhone capture · built-in sample data'), 'Command Helm retains native sample-data provenance');
check(project('command-helm-remote').links.some((link) => link.href === 'https://apps.apple.com/us/app/command-helm/id6829226962') && /iPhone · iPad/.test(wording('command-helm-remote').facts) && /configured connection are required/.test(wording('command-helm-remote').summary), 'Command Helm retains its reviewed store link, platforms and host requirement');
check(project('savepoint').portfolio.every((shot) => shot.evidence === 'Native component preview · sample project · November 2026'), 'Bonfire retains the historical component previews');
check(wording('savepoint').title === 'Bonfire' && wording('savepoint').status === 'Released December 2026' &&
  /iPhone · iPad/.test(wording('savepoint').facts) && /November 2026 component previews/.test(wording('savepoint').summary),
  'Bonfire distinguishes the iPhone and iPad release from the earlier component previews');
const bonfire = live.pages.get('work/savepoint.html');
check(bonfire.includes('href="https://apps.apple.com/us/app/bonfire-creative-studio/id6829991855"') &&
  bonfire.includes('href="../products/bonfire"'), 'Bonfire links to the App Store and the released screenshots');
check(home.includes('href="work/savepoint.html">Bonfire</a>'), 'the register retains the work URL under the released name');
// Storefronts, previews and source repositories are different destinations.
// Check the built standalone pages as well as the shared editor renderer.
const edited = structuredClone(data);
edited.projects.find(p => p.slug === 'bayzyl').links = [];
check(withPublicLinks(edited).projects.find(p => p.slug === 'bayzyl').links.length === 0, 'editor changes override release defaults');
check(JSON.stringify(original) === JSON.stringify(JSON.parse(readFileSync(join(siteRoot, 'data/projects.json')))), 'adding release links does not change source records');
const builtPage = path => readFileSync(join(siteRoot, 'dist', path), 'utf8');
const shop = builtPage('shop.html');
const breakdown = builtPage('portfolio-breakdown.html');
const containsLink = (html, url) => html.includes('href="' + url + '"');
const appleProducts = {
  'prismet-app': '6785993194', 'shorepact': '6829396529', 'savepoint': '6829991855',
  'littlebigville': '6840604060', 'the-borrowed-sea': '6847126640', 'command-helm-remote': '6829226962',
};
for (const [slug, id] of Object.entries(appleProducts)) {
  const app = project(slug).links.find(l => l.href.startsWith('https://apps.apple.com/') && l.href.endsWith('/id' + id));
  check(!!app, slug + ' has the verified App Store ID');
  for (const page of [home, live.pages.get('work/' + slug + '.html'), shop, breakdown]) {
    check(containsLink(page, app.href), slug + ' has the same destination on every primary surface');
  }
}
for (const [slug, path] of [['bayzyl','Bayzyl/releases/latest'], ['command-helm','command-helm-desktop/releases']]) {
  const release = 'https://github.com/sagedeutschle/' + path;
  for (const page of [home, live.pages.get('work/' + slug + '.html'), shop, breakdown, builtPage('tools.html')]) {
    check(containsLink(page, release), slug + ' has a public package link');
  }
  const repo = release.split('/releases')[0];
  check(containsLink(live.pages.get('work/' + slug + '.html'), repo), slug + ' keeps source separate from downloads');
}
check(containsLink(shop, 'https://gtrktscrb.itch.io/wizard-king-simulator'), 'the desktop game has a public listing');
for (const wallpaper of JSON.parse(readFileSync(join(siteRoot, 'data/shop.json'))).filter(item => item.section === 'wallpapers')) {
  check(containsLink(live.pages.get('work/livedesk.html'), wallpaper.url), 'LiveDesk links to ' + wallpaper.id);
}
check(containsLink(home, '/shop#downloads') && shop.includes('id="downloads"'), 'the app downloads section is reachable');
for (const [path, slug] of [
  ['bayzyl.html', 'bayzyl'], ['shorepact.html', 'shorepact'], ['bonfire/support.html', 'savepoint'],
  ['borrowed-sea/support.html', 'the-borrowed-sea'], ['shorepact/support.html', 'shorepact'],
  ['littlebigville/support.html', 'littlebigville'], ['wizard-king-simulator/support.html', 'wizard-king-simulator'],
]) {
  const editions = project(slug).links.filter(l => /apps\.apple\.com|itch\.io|\/releases\/latest$/.test(l.href));
  check(editions.length > 0 && editions.every(l => containsLink(builtPage(path), l.href)), path + ' links all public editions');
}
check(!home.includes('Apple availability follows review') && !builtPage('shorepact.html').includes('Apple availability follows review'), 'no obsolete Apple review messaging');
// The page for recruiters is a library page (data/pages.json, slug "recruiters"), so its words stay editable at /edit.
// These contracts hold whatever the words say: the hero's employer link opens it, every record it names is shown
// with its case study and the same public links as the register, and the profiles are the owner's.
const recruitersPage = JSON.parse(readFileSync(join(siteRoot, 'data/pages.json'))).pages.find(p => p.slug === 'recruiters');
check(recruitersPage?.status === 'published', 'the page for recruiters is published');
const recruiters = builtPage('recruiters.html');
check(!recruiters.includes('name="robots"'), 'the page for recruiters can be indexed');
check(/<a class="btn" href="recruiters\.html"[^>]*>/.test(builtPage('index.html')), 'the hero employer link opens the page for recruiters');
const namedRecords = recruitersPage.sections.filter(s => s.type === 'records' && !s.hidden).flatMap(s => s.props.slugs.split(',').map(slug => slug.trim()).filter(Boolean));
check(namedRecords.length > 0 && new Set(namedRecords).size === namedRecords.length, 'the page for recruiters names each record once');
for (const slug of namedRecords) {
  const record = project(slug);
  check(!!record && !record.hidden && containsLink(recruiters, 'work/' + slug + '.html'), slug + ' is shown to recruiters with its case study');
  for (const link of (record?.links || []).filter(l => !l.detailOnly)) check(containsLink(recruiters, link.href), slug + ' keeps its ' + link.label + ' link for recruiters');
}
for (const profile of ['linkedin', 'github']) check(containsLink(recruiters, data.owner[profile]), 'the page for recruiters links the ' + profile + ' profile');
for (const [path, html] of live.pages) {
  const ids = [...html.matchAll(/\bid="([^"]+)"/g)].map((m) => m[1]);
  check(new Set(ids).size === ids.length, `${path}: unique ids`);
  if (galleries(html).length) check((html.match(/<dialog /g) || []).length === 1 && html.includes('aria-labelledby="viewer-title"'), `${path}: one labelled viewer`);
}
check(galleries(home).every((g) => (g.match(/<img /g) || []).length === (g.match(/loading="lazy"/g) || []).length), 'homepage galleries all lazy');
for (const mode of ['edit', 'preview']) {
  const out = renderSite({ ...options, [mode]: true });
  const html = out.pages.get('index.html');
  check(!html.includes('<dialog ') && html.includes('data-gallery-edit'), `${mode}: overlay disabled for editor`);
  check(links(html).length >= links(home).length, `${mode}: actual fallback links retained`);
}
const modified = structuredClone(data), p = modified.projects.find((p) => p.portfolio);
p.portfolio = [{ ...p.portfolio[0], caption: '<script>unsafe</script> & "caption"', alt: '<img onerror="bad">', evidence: '<b>label</b>' }, p.portfolio[0], { src: '../../private.webp' }, { src: 'assets/missing.webp' }];
const adversarial = galleries(renderSite({ ...options, data: modified }).pages.get(`work/${p.slug}.html`))[0];
check(links(adversarial).length === 1, 'duplicate, missing and invalid paths filtered');
check(adversarial.includes('&lt;script&gt;unsafe&lt;/script&gt;') && adversarial.includes('&lt;b&gt;label&lt;/b&gt;') && !adversarial.includes('<script>unsafe'), 'captions, labels and alt are escaped');
console.log(`✓ portfolio-check: ${checks} render contracts passed`);
