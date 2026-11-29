// render.js — turns the site's words and data into HTML. Pure: no filesystem, no Node APIs, so the same code
// runs in the build (build.mjs), in the editor's live preview (pages/edit.js, in the browser) and in tests.
//
//   renderSite({ data, site, work, assets, urls, preview }) → { pages, missing, shown, projects, layoutState }
//
//   data     data/projects.json, parsed
//   site     content/site.md as { key: text }
//   work     { slug: content/work/<slug>.md as { key: text } }
//   assets   { size(p) → { w, h }, has(p) → boolean, url(p) → the URL to write for p (throws when p is missing) };
//            p is a path under showcase/, such as assets/minecraft/x.webp
//   urls     { css, js, og }: the URLs of site.css, site.js and the share image
//   styles   data/styles.json, parsed (optional): the wording it styles is marked so its rules can find it
//   pages    data/pages.json, parsed (optional): sections added to the home page and whole pages, built from the
//            section library (sections.js). drafts: true also renders pages still marked draft (the editor's preview)
//   preview  true for the artifact preview: every piece of wording carries its key (data-edit), plus its own editor
//   edit     true for the editor at /edit: wording carries its key and hidden sections and records stay on the page
//            (class is-off), so they can be selected and brought back
//
// pages maps a path in the site (index.html, work/<slug>.html, colophon.html) to its HTML. missing lists content keys
// a page asked for and did not find.
import { inline, plain, listItems, factPairs } from './format.js';
import { styledKeys } from './styles.js';
import { renderSection, validSlug, validAsset } from './sections.js';

// Spectrum order, red deviates least: desktop, apps, worlds, minecraft, web, ai.
export const SPECTRUM = ['desktop', 'apps', 'worlds', 'minecraft', 'web', 'ai'];
export const SECTION_IDS = ['selected', 'work', 'plate', 'lenses', 'about'];

export function renderSite({ data, site: S, work: W, assets, urls, styles = null, pages: PAGES = null, drafts: DRAFTS = false, preview: PREVIEW = false, edit: EDIT = false }) {
const ANNOTATE = PREVIEW || EDIT;
// The body below is not indented: its template literals carry the pages' own whitespace.
const { size: sizeOf, has, url: asset } = assets;
const { css: CSS_URL, js: JS_URL, og: OG_URL } = urls;
const pages = new Map();
const emit = (path, html) => pages.set(path, html);
const { owner, beams, lenses, projects } = data;
const beamById = Object.fromEntries(beams.map((b) => [b.id, b]));

// ── words ───────────────────────────────────────────────────────────────────────────────────
const missing = new Set();
const site = (key) => { if (!(key in S)) { missing.add(`content/site.md → ## ${key}`); return key; } return S[key]; };
const ABOUT_PARAS = Object.keys(S).filter((key) => /^about\.p\d+$/.test(key)).sort((a, b) => a.slice(7) - b.slice(7));
const work = (slug, f) => { const v = W[slug][f]; if (v === undefined) { missing.add(`content/work/${slug}.md → ## ${f}`); return ''; } return v; };
const esc = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
// In --preview every piece of wording carries its key, so the page editor can save edits back.
// On the site only wording that data/styles.json styles is marked (data-s), so its rules can find it.
const STYLED = styledKeys(styles);
const ed = (key, raw) => (ANNOTATE ? ` data-edit="${esc(key)}" data-src="${esc(raw)}"` : STYLED.has(key) ? ` data-s="${esc(key)}"` : '');
const T = (key, vars) => ({ a: ed(key, site(key)), h: inline(site(key), vars), p: plain(site(key), vars) });
const P = (slug, f) => ({ a: ed(`work.${slug}.${f}`, work(slug, f)), h: inline(work(slug, f)), p: plain(work(slug, f)) });
const isTodo = (p) => p.todo === true;

// ── images: every <img> carries width/height; srcset comes from the variants the assets report ─
// Responsive variants are <name>-<w>.webp next to the source (showcase/tools/image-variants.mjs writes them; the build
// encodes nothing). Each one narrower than the source joins srcset at its real width.
const LADDER = [128, 192, 360, 720, 1080, 1440];
const variantsOf = (p) => {
  const { w } = sizeOf(p);
  return LADDER.map((n) => p.replace(/\.webp$/, `-${n}.webp`)).filter((v) => v !== p && has(v))
    .map((v) => ({ v, w: sizeOf(v).w })).filter((x) => x.w < w);
};
// sizes = how wide the image is drawn, in CSS px. .wrap is at most 1240px with clamp(16px, 4vw, 56px) gutters, so its
// content is 100vw − 32px, then 92vw, then 1128px. Lazy images get sizes="auto" first: Chromium replaces it with the
// laid-out width; other browsers skip it and use the list after it (WRAP when the caller doesn't say: never too small).
const WRAP = '(max-width: 400px) calc(100vw - 32px), (max-width: 1240px) 92vw, 1128px';
const SIZES_BY_PATH = [[/-thumb\.webp$/, '(max-width: 900px) 72px, 96px'], [/\/tiles\//, '72px']];
const sizesFor = (p) => (SIZES_BY_PATH.find(([re]) => re.test(p)) || [null, WRAP])[1];
// The inside of a door frame (two doors across above 760px, 3vw apart) times k, for modules drawn at a share of it.
const DOOR = (k) => `(max-width: 400px) calc(${k} * (100vw - 34px)), (max-width: 760px) calc(${k} * (92vw - 2px)), (max-width: 1240px) calc(${k} * (44.5vw - 2px)), ${Math.round(541 * k)}px`;
/** <img> with width/height from the file, lazy by default. root = '' on the home page, '../' on project pages.
 *  srcset comes from the variants on disk unless given; sizesAttr says how wide the image is drawn. */
function img(p, { alt = '', root = '', cls = '', lazy = true, sizesAttr = '', srcset = '', priority = false } = {}) {
  if (!validAsset(p)) throw new Error(`not an image path under assets/: ${String(p).slice(0, 80)}`);   // covers and galleries come from data files
  const out = asset(p), { w, h } = sizeOf(p);
  const at = (u) => (u.startsWith('data:') ? u : root + u);          // an image added in the editor is drawn from its own data until it is on the site
  const vs = srcset ? [] : variantsOf(p);
  if (vs.length) {
    srcset = [...vs.map((x) => `${at(asset(x.v))} ${x.w}w`), `${at(out)} ${w}w`].join(', ');
    sizesAttr = `${lazy ? 'auto, ' : ''}${sizesAttr || sizesFor(p)}`;
  }
  return `<img${cls ? ` class="${cls}"` : ''} src="${at(out)}"${srcset ? ` srcset="${srcset}" sizes="${sizesAttr}"` : ''} width="${w}" height="${h}" alt="${esc(alt)}"${lazy ? ' loading="lazy" decoding="async"' : priority ? ' fetchpriority="high"' : ''}>`;
}
// The website mark has its own small SVG; the app and legacy tool icons keep their identities.
const FAVICON = 'prismet-mark.svg';

// ── shared pieces ───────────────────────────────────────────────────────────────────────────
const hue = (id) => `--h:var(--${id});--hi:var(--${id}-ink)`;
const arrow = '<svg class="ext" viewBox="0 0 12 12" width="11" height="11" aria-hidden="true"><path d="M3 9.5 9.5 3M4.5 3h5v5" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"/></svg>';
// The artifact preview can't load fonts from its own files, so it uses Google Fonts; production self-hosts.
const GOOGLE_FONTS = '<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Marcellus&family=Martian+Mono:wdth,wght@75..112.5,100..800&display=swap">';
// The mark: a beam refracted through a brass prism into six distinct bands of dispersed light.
const mark = (size = 28) => `<svg class="mark" width="${size}" height="${size}" viewBox="0 0 64 64" aria-hidden="true">
  <path d="M41 30 63 15V20Z" fill="#EF6573"/>
  <path d="M41 30 63 20V25Z" fill="#F4A24D"/>
  <path d="M41 30 63 25V30Z" fill="#E7CA65"/>
  <path d="M41 30 63 30V35Z" fill="#69BB84"/>
  <path d="M41 30 63 35V40Z" fill="#64A2DA"/>
  <path d="M41 30 63 40V45Z" fill="#A27CDE"/>
  <path d="M41 30 63 15" fill="none" stroke="var(--brass)" stroke-width="1.5"/>
  <path d="M2 30H21" fill="none" stroke="var(--ink)" stroke-width="3"/>
  <path d="M21 30H41" fill="none" stroke="var(--ink)" stroke-width="1.5" opacity=".55"/>
  <path d="M31 9 49 48H13Z" fill="none" stroke="var(--brass)" stroke-width="3" stroke-linejoin="round"/>
</svg>`;

const head = ({ title, desc, root = '', noindex = false, url = '', project = null }) => `<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>${esc(title)}</title>
<meta name="description" content="${esc(desc)}">${noindex ? '\n<meta name="robots" content="noindex">' : ''}
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(desc)}">
<meta property="og:image" content="${project?.appIcon ? `https://prismet.xyz${esc(project.appIcon)}.png` : OG_URL}">
<meta property="og:image:width" content="${project?.appIcon ? 1024 : 1200}">
<meta property="og:image:height" content="${project?.appIcon ? 1024 : 630}">
<meta property="og:image:alt" content="${esc(project?.appIconAlt || plain(site('og.image_alt')))}">
<meta property="og:type" content="website">
<meta name="twitter:card" content="${project?.appIcon ? 'summary' : 'summary_large_image'}">${url ? `\n<meta property="og:url" content="https://prismet.xyz/${esc(url)}">` : ''}
<meta name="theme-color" content="#0F161D" media="(prefers-color-scheme: dark)">
<meta name="theme-color" content="#E4E8EA" media="(prefers-color-scheme: light)">
${project?.appIcon ? `<link rel="icon" type="image/png" sizes="64x64" href="${esc(project.appIcon)}-64.png">
<link rel="apple-touch-icon" href="${esc(project.appIcon)}-192.png">` : `<link rel="icon" type="image/svg+xml" href="${root}${FAVICON}">`}
<link rel="preload" href="${root}assets/fonts/Marcellus.woff2" as="font" type="font/woff2" crossorigin>
${PREVIEW ? GOOGLE_FONTS + '\n' : ''}<link rel="stylesheet" href="${root}${CSS_URL}">${PREVIEW ? `\n<link rel="stylesheet" href="${root}editor.css">` : ''}
<script src="${root}${JS_URL}"></script>`;
const scripts = (root = '') => (PREVIEW ? `<script src="${root}editor.js"></script>` : '');
// In the artifact preview the home page is the artifact itself, so links to it point at the folder, not index.html.
const HOME = (root = '') => (PREVIEW ? (root || './') : `${root}index.html`);

const bar = (root = '') => {
  const [w, arcade, tools, big, a, contact] = ['nav.work', 'nav.arcade', 'nav.tools', 'nav.build_big', 'nav.about', 'nav.contact'].map((key) => T(key));
  return `<a class="skip" href="#main">Skip to content</a>
<header class="bar product-bar"><div class="wrap">
  <a class="brand" href="${HOME(root)}">${mark(28)}<strong>Prismet</strong><span>${esc(owner.name)}</span></a>
  <nav class="nav product-nav" aria-label="Main">
    <a href="${HOME(root)}#work"${w.a}>${w.h}</a>
    <a href="${root}arcade.html"${arcade.a}>${arcade.h}</a>
    <a href="${root}tools.html"${tools.a}>${tools.h}</a>
    <a href="${root}bayzyl.html"${big.a}>${big.h}</a>
    <a href="${HOME(root)}#about"${a.a}>${a.h}</a>
    <a href="${HOME(root)}#hire"${contact.a}>${contact.h}</a>${navPages(root)}
  </nav>
  <button class="btn theme keep" type="button" id="theme-toggle" aria-label="${esc(T('footer.day_night').p)}" data-to-day="${esc(T('theme.to_day').p)}" data-to-night="${esc(T('theme.to_night').p)}"><span class="sun" aria-hidden="true"></span></button>
</div></header>`;
};

const footer = (root = '') => `<footer><div class="wrap">
  <span${T('footer.copyright').a}>${T('footer.copyright').h}</span>
  <nav aria-label="Footer"><a href="/shop">Prismet shop</a><a href="${HOME(root)}#work">${T('nav.work').h}</a><a href="${HOME(root)}#lenses">${T('nav.lenses').h}</a><a href="${root}bayzyl.html">${T('nav.build_big').h}</a><a href="${HOME(root)}#about">${T('nav.about').h}</a>${navPages(root)}<a href="${root}colophon.html"${T('footer.colophon').a}>${T('footer.colophon').h}</a><a href="${esc(owner.itch)}">itch.io</a><a href="${esc(owner.github)}">GitHub</a><a href="${esc(owner.linkedin)}">LinkedIn</a><a href="${esc(owner.fiverr)}">Fiverr</a></nav>
</div></footer>`;

const factRows = (slug, extra = [], limit = Infinity) => [...extra, ...factPairs(work(slug, 'facts')).map(([k, v], i) => ({
  k: { a: ed(`work.${slug}.facts.${i}.label`, k), h: inline(k) },
  v: { a: ed(`work.${slug}.facts.${i}.value`, v), h: inline(v) },
}))].slice(0, limit);
const factList = (rows, cls = '') => `<dl class="facts${cls ? ' ' + cls : ''}">${rows.map(({ k, v }) => `<div><dt${k.a}>${k.h}</dt><dd${v.a}>${v.h}</dd></div>`).join('')}</dl>`;
const beamLabel = (id) => T(`beam.${id}`);
const status = (p) => (isTodo(p) ? T('project.in_progress') : P(p.slug, 'status'));
const typeLine = (p) => (W[p.slug].tag ? P(p.slug, 'tag') : beamLabel(p.beam));

// Access links, classified so the register can show them as Source · App Store · Live.
function accessOf(p, root = '') {
  const links = (p.links || []).map((l) => {
    const kind = /github/i.test(l.label) || /github\.com/.test(l.href) ? 'source' : /app store/i.test(l.label) ? 'appstore' : 'live';
    const href = l.href.startsWith('/') ? root + '..' + l.href : l.href;
    const external = /^https?:/.test(l.href);
    return { ...l, kind, external, href: l.href.startsWith('/') ? (root ? '..' + l.href : l.href) : href };
  });
  return links;
}
const accessLabel = { source: 'access.source', appstore: 'access.appstore', live: 'access.live' };
const accessLinks = (p, root = '', withLabel = false) => accessOf(p, root).map((l) => `<a class="link" href="${esc(l.href)}">${withLabel ? esc(l.label) : T(accessLabel[l.kind]).h}${l.external ? arrow : ''}</a>`).join('');

// ── layout (projects.json → layout, featuredOrder, per-project hidden) ──────────────────────
const bySlug = Object.fromEntries(projects.map((p) => [p.slug, p]));
const L = data.layout || {};
// Library sections added to the home page (data/pages.json → home) take part in the same order and hiding as the built-in ones.
const HOME_CUSTOM = (PAGES?.home || []).filter((s) => s && typeof s.id === 'string' && !SECTION_IDS.includes(s.id));
const ALL_IDS = [...SECTION_IDS, ...HOME_CUSTOM.map((s) => s.id)];
const sectionOrder = [...(L.sections || []).filter((id) => ALL_IDS.includes(id)), ...ALL_IDS.filter((id) => !(L.sections || []).includes(id))];
// Pages made at /edit. A draft is not built; a hidden page is built but kept out of the navigation and of search.
const CUSTOM = (PAGES?.pages || []).filter((p) => p && validSlug(p.slug) && (ANNOTATE || DRAFTS || p.status !== 'draft'));
const NAV_PAGES = CUSTOM.filter((p) => p.nav && p.status === 'published');
const navPages = (root) => NAV_PAGES.map((p) => `<a href="${root}${p.slug}.html">${esc(p.navLabel || p.title || p.slug)}</a>`).join('');
const hiddenSections = new Set(L.hiddenSections || []);
const shown = projects.filter((p) => !p.hidden && !isTodo(p));
const featuredSlugs = (data.featuredOrder || []).filter((s) => bySlug[s] && shown.includes(bySlug[s]));
const off = (isOff) => (isOff ? ' is-off' : '');
const tierOf = (p) => (featuredSlugs.includes(p.slug) ? 'principal' : p.tier === 'cabinet' ? 'cabinet' : 'records');
const href = (p, root = '') => `${root}work/${p.slug}.html`;

// ── the hall plan (hero + navigation): six wings around a rotunda, the prism in its floor ────
function plan() {
  // Surveyed, not sketched: every line ends on the surface it meets. Corridor walls start on the rotunda's circle and
  // stop at the room's inner wall, which opens a doorway between them; the white beam runs on the cross axis from the
  // inner ring to the prism's face; the beacon runs north from the rotunda to the court wall.
  const W_ = 720, H_ = 540, cx = 360, cy = 270, R = 78, Ri = 60, half = 7;
  const count = (id) => shown.filter((p) => p.beam === id).length;
  const rooms = { desktop: [48, 60], apps: [48, 216], worlds: [48, 372], minecraft: [472, 60], web: [472, 216], ai: [472, 372] };
  const rw = 200, rh = 108;
  const f = (v) => String(Math.round(v * 10) / 10);
  const wings = SPECTRUM.map((id, i) => {
    const [rx, ry] = rooms[id], left = rx < cx;
    const ex = left ? rx + rw : rx, ey = ry + rh / 2;          // the room's inner wall, at its middle
    const dx = ex - cx, dy = ey - cy, len = Math.hypot(dx, dy), ux = dx / len, uy = dy / len, nx = -uy, ny = ux;
    // A wall `half` either side of the corridor's axis: from the rotunda's circle to the room's inner wall (x = ex).
    const wall = (s) => {
      const fx = cx + nx * s * half, fy = cy + ny * s * half, t0 = Math.sqrt(R * R - half * half), t1 = (ex - fx) / ux;
      return [fx + ux * t0, fy + uy * t0, ex, fy + uy * t1];
    };
    const [a, b] = [wall(1), wall(-1)], top = Math.min(a[3], b[3]), bot = Math.max(a[3], b[3]);
    // The room's walls, open where the corridor comes in.
    const room = left
      ? `M${ex} ${f(bot)}V${ry + rh}H${rx}V${ry}H${ex}V${f(top)}`
      : `M${ex} ${f(top)}V${ry}H${rx + rw}V${ry + rh}H${ex}V${f(bot)}`;
    const n = count(id), label = beamLabel(id), lead = shown.find((p) => p.beam === id);
    return `<a class="wing" href="#work" data-beam="${id}" style="--i:${i}" aria-label="${esc(label.p)}: ${n} record${n === 1 ? '' : 's'}">
      <path class="wall" d="M${f(a[0])} ${f(a[1])}L${f(a[2])} ${f(a[3])}" pathLength="1"/>
      <path class="wall" d="M${f(b[0])} ${f(b[1])}L${f(b[2])} ${f(b[3])}" pathLength="1"/>
      <path class="inlay" d="M${f(cx + ux * R)} ${f(cy + uy * R)}L${ex} ${ey}" stroke="var(--${id})" pathLength="1"/>
      <rect class="room-fill" x="${rx}" y="${ry}" width="${rw}" height="${rh}"/>
      <path class="room" d="${room}" pathLength="1"/>
      <text class="room-name" x="${rx + rw / 2}" y="${ry + 46}" text-anchor="middle"${ed(`beam.${id}`, site(`beam.${id}`))}>${esc(label.p)}</text>
      <text class="room-lead" x="${rx + rw / 2}" y="${ry + 74}" text-anchor="middle">${lead ? esc(plain(work(lead.slug, 'title'))) + (n > 1 ? ` + ${n - 1}` : '') : ''}</text>
    </a>`;
  }).join('');
  // Four piers carry the dome, standing in the ambulatory between the two rings on the diagonals, clear of every corridor.
  const pd = (R + Ri) / 2 / Math.SQRT2;
  const piers = [[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([sx, sy]) => `<rect class="pier" x="${f(cx + sx * pd - 4.5)}" y="${f(cy + sy * pd - 4.5)}" width="9" height="9" pathLength="1"/>`).join('');
  // The prism: an equilateral triangle centred on the rotunda; the beam meets its left face on the cross axis.
  const ph = 72, pw = 42, apex = cy - ph * 2 / 3, base = cy + ph / 3, face = cx - pw * (cy - apex) / ph;
  return `<figure class="plan plan-strip" id="plan">
<svg viewBox="0 0 ${W_} ${H_}" role="group" aria-label="${esc(T('plan.caption').p)}">
  <defs><radialGradient id="prism-light"><stop stop-color="var(--ai-ink)" stop-opacity=".7"/><stop offset="1" stop-color="var(--ai-ink)" stop-opacity="0"/></radialGradient></defs>
  <g class="g-court"><rect class="court" x="24" y="24" width="${W_ - 48}" height="${H_ - 48}" pathLength="1"/><rect class="court inner" x="34" y="34" width="${W_ - 68}" height="${H_ - 68}" pathLength="1"/></g>
  <g class="g-rotunda">
    <path class="beacon" d="M${cx} ${cy - R}V34" pathLength="1"/>
    <circle class="rotunda" cx="${cx}" cy="${cy}" r="${R}" pathLength="1"/>
    <circle class="rotunda inner" cx="${cx}" cy="${cy}" r="${Ri}" pathLength="1"/>
    ${piers}
    <g class="optics" aria-hidden="true">
      <circle class="prism-halo" cx="${cx}" cy="${cy}" r="94" fill="url(#prism-light)"/>
      <path class="beam-in" d="M${cx - Ri} ${cy}H${f(face)}"/>
      <g class="refraction">
        <path d="M${f(2 * cx - face)} ${cy}L${cx + Ri - 3} ${cy - 30}V${cy - 10}Z" fill="var(--ai-ink)"/>
        <path d="M${f(2 * cx - face)} ${cy}L${cx + Ri - 3} ${cy - 10}V${cy + 10}Z" fill="var(--live)"/>
        <path d="M${f(2 * cx - face)} ${cy}L${cx + Ri - 3} ${cy + 10}V${cy + 30}Z" fill="#7654AD"/>
        <path class="refraction-edge" d="M${f(2 * cx - face)} ${cy}L${cx + Ri - 3} ${cy - 30}"/>
      </g>
      <path class="prism" d="M${cx} ${f(apex)}L${cx + pw} ${f(base)}L${cx - pw} ${f(base)}Z" pathLength="1"/>
      <path class="prism-facet" d="M${cx} ${f(apex)}V${f(base)}H${cx + pw}Z"/>
      <path class="beam-in" d="M${f(face)} ${cy}H${f(2 * cx - face)}"/>
    </g>
  </g>
  <g class="g-wings">${wings}</g>
</svg>
<div class="lantern" aria-hidden="true"></div>
<figcaption>
  <span${T('plan.caption').a}>${T('plan.caption').h}</span>
  <ul class="wing-list" aria-label="Wings">${SPECTRUM.map((id) => { const b = beamLabel(id), n = count(id); return `<li><a href="#work" data-beam="${id}" style="${hue(id)}" aria-label="${esc(b.p)}: ${n} record${n === 1 ? '' : 's'}"><i></i><span${b.a}>${b.h}</span><small>${(() => { const lead = shown.find((p) => p.beam === id); return lead ? esc(plain(work(lead.slug, 'title'))) + (n > 1 ? ` <span class="wing-more">+ ${n - 1}</span>` : '') : ''; })()}</small></a></li>`; }).join('')}</ul>
</figcaption>
</figure>`;
}

// ── signature modules: one per room, only where the data exists ─────────────────────────────
const tileSrc = (id) => `assets/prismet/tiles/${id}.webp`;
function doorModule(p, root = '') {
  const g = p.gallery || [];
  switch (p.room) {
    case 'bench': {
      const step = p.steps[3];
      return `<figure class="mod bench-door">${img('assets/minecraft/bayzyl-scene-plaza-dome.webp', { root, alt: (p.shotAlts || [])[0] || '' })}<figcaption><code>${esc(step.command)}</code><span>${esc(step.title)}</span></figcaption></figure>`;
    }
    case 'arcade':     // two rows of three: the whole wall would not fit a door, and a hidden third row only costs requests
      return `<div class="mod tile-mosaic" aria-hidden="true">${(p.tiles || []).slice(0, 6).map((t) => img(tileSrc(t), { root, alt: '' })).join('')}</div>`;
    case 'bridge': {   // two justified rows: columns in proportion to each face, so every row is one height and no frame is cropped
      const face = (n) => `assets/helm2/${n}.webp`, ratio = (n) => { const { w, h } = sizeOf(face(n)); return (w / h).toFixed(3); };
      return `<div class="mod face-quad" aria-hidden="true">${[['chronos', 'net'], ['cpu', 'gpu']].map((r) => `<div class="face-row" style="grid-template-columns:${r.map((n) => `${ratio(n)}fr`).join(' ')}">${r.map((n) => img(face(n), { root, alt: '' })).join('')}</div>`).join('')}</div>`;
    }
    case 'notebook':
      return `<figure class="mod plate-door">${img(p.doorCover || g[2] || p.cover, { root, alt: (p.shotAlts || [])[2] || '' })}</figure>`;
    default:
      return p.cover ? `<figure class="mod plate-door">${img(p.cover, { root, alt: '' })}</figure>` : '';
  }
}

// ── the bench's drawing: the tower in elevation, dimensioned from the command that built it ──
// Read from the step (/hcyl <pattern> <r> <h>  +  /hpyramid <pattern> <s>) and drawn with Bayzyl's native generator
// geometry (NativeShapeAdapter): a drum of true radius r + ½, so 2r + 1 blocks across, h layers high; a roof of s layers,
// 2s − 1 blocks at the eaves, one block in on each side per layer. The fine lines on the drum fall where the
// generator's circle steps back a block, which is why the built tower is fluted. One unit per block; chalk on stone.
function elevation(p) {
  const i = (p.steps || []).findIndex((st) => /\/hcyl\b/.test(st.command) && /\/hpyramid\b/.test(st.command));
  if (i < 0) return '';
  const [cyl, pyr = ''] = p.steps[i].command.split(/\s+\+\s+/);
  const c = cyl.match(/^(\/hcyl\s+\S+)\s+(\d+)\s+(\d+)\s*$/), y = pyr.match(/^(\/hpyramid\s+\S+)\s+(\d+)\s*$/);
  if (!c || !y) return '';
  const r = +c[2], h = +c[3], s = +y[2], u = 12, f = (v) => String(Math.round(v * 100) / 100);
  const rx = r + 0.5, half = rx * u;
  const depth = (x) => Math.floor(rx * Math.sqrt(Math.max(0, 1 - (x / rx) ** 2)));   // the front-most block of column x
  const eave = (k) => (s - 1 - k + 0.5) * u;                                          // half-width of roof layer k
  const wide = Math.max(half, eave(0)), ax = 18 + wide, roofTop = 16, top = roofTop + s * u, gy = top + h * u;
  const dx = ax + wide + 26, W = dx + 34, H = gy + 46, dy = gy + 22;
  const tick = (x, yy) => `M${f(x - 4)} ${f(yy + 4)}L${f(x + 4)} ${f(yy - 4)}`;
  let roof = `M${f(ax - eave(0))} ${top}`;
  for (let k = 0; k < s; k++) { roof += `V${top - (k + 1) * u}`; if (k < s - 1) roof += `H${f(ax - eave(k + 1))}`; }
  roof += `H${f(ax + eave(s - 1))}`;
  for (let k = s - 1; k >= 0; k--) { roof += `V${top - k * u}`; if (k > 0) roof += `H${f(ax + eave(k - 1))}`; }
  roof += 'Z';
  const joints = Array.from({ length: s - 1 }, (_, j) => `M${f(ax - eave(j + 1))} ${top - (j + 1) * u}H${f(ax + eave(j + 1))}`).join('');
  const flutes = Array.from({ length: r }, (_, x) => x).filter((x) => depth(x) !== depth(x + 1))
    .flatMap((x) => [-1, 1].map((sg) => `M${f(ax + sg * (x + 0.5) * u)} ${top}V${gy}`)).join('');
  const cmd = (m) => `<code class="cmd">${esc(m[1]).replace(/,/g, ',<wbr>')} <b>${esc(m.slice(2).join(' '))}</b></code>`;
  const t = T('art.elevation_title', { n: i + 1 }), note = T('art.elevation_note'), alt = T('art.elevation_alt', { w: 2 * r + 1, h, s });
  return `<figure class="elevation">
      <svg viewBox="0 0 ${f(W)} ${f(H)}" role="img" aria-label="${esc(alt.p)}">
        <path class="axis" d="M${ax} ${roofTop - 12}V${dy + 8}"/>
        <path class="line" d="M${f(ax - half)} ${top}V${gy}H${f(ax + half)}V${top}"/>
        <path class="line" d="${roof}"/>
        <path class="fine" d="${joints}${flutes}"/>
        <path class="ground" d="M${f(ax - wide - 14)} ${gy}H${f(ax + wide + 14)}"/>
        <path class="dim" d="M${f(ax + half + 4)} ${gy}H${dx + 5}M${f(ax + wide + 4)} ${top}H${dx + 5}M${f(ax + eave(s - 1) + 4)} ${roofTop}H${dx + 5}M${dx} ${gy}V${roofTop}${tick(dx, gy)}${tick(dx, top)}${tick(dx, roofTop)}M${f(ax + half)} ${gy + 4}V${dy + 5}M${ax} ${dy}H${f(ax + half)}${tick(ax, dy)}${tick(ax + half, dy)}"/>
        <text x="${dx + 8}" y="${f((gy + top) / 2)}">${h}</text>
        <text x="${dx + 8}" y="${f((top + roofTop) / 2)}">${s}</text>
        <text x="${f(ax + half / 2)}" y="${dy + 17}" text-anchor="middle">r ${r}</text>
      </svg>
      <figcaption><span class="elev-title"${t.a}>${t.h}</span>${cmd(c)}${cmd(y)}<small${note.a}>${note.h}</small></figcaption>
    </figure>`;
}

function signature(p, root = '../') {
  const s = p.slug;
  if (p.steps) {
    const t = T('bench.title'), c = T('bench.caption');
    return `<section class="sig bench" aria-labelledby="bench-title">
  <div class="wrap">
    <div class="sig-head"><h2 id="bench-title"${t.a}>${t.h}</h2><p${c.a}>${c.h}</p></div>
    <div class="bench-grid">
    <div class="stepper" data-stepper>
      <ol class="steps">${p.steps.map((st, i) => `<li class="step"${i === p.steps.length - 1 ? ' aria-current="step"' : ''} data-step="${i}">
        ${img(`assets/bench/step-${i}.webp`, { root, alt: st.command ? `${st.title}: the test plaza after ${st.command}` : st.title, lazy: i !== p.steps.length - 1, priority: i === p.steps.length - 1 })}
        ${st.command ? `<p class="step-cmd"><code>${esc(st.command)}</code></p>` : ''}
        <p class="step-title"><span class="step-n">${i + 1}/${p.steps.length}</span> ${esc(st.title)}</p>
      </li>`).join('')}</ol>
      <div class="step-nav"><button type="button" class="btn" data-prev aria-label="${esc(T('bench.previous').p)}"><svg viewBox="0 0 12 12" width="12" height="12" aria-hidden="true"><path d="M8 1.5 3.5 6 8 10.5" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg></button><output aria-live="polite">${esc(T('bench.step').p)} ${p.steps.length} / ${p.steps.length}</output><button type="button" class="btn" data-next aria-label="${esc(T('bench.next_step').p)}"><svg viewBox="0 0 12 12" width="12" height="12" aria-hidden="true"><path d="M4 1.5 8.5 6 4 10.5" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg></button></div>
    </div>
    ${elevation(p)}
    </div>
  </div>
</section>`;
  }
  if (p.tiles) {
    const t = T('arcade.title'), oh = T('arcade.opens_here');
    const lensHref = { steamrewind: '/steam', debtclock: '/debt' };
    return `<section class="sig arcade" aria-labelledby="arcade-title"><div class="wrap">
  <div class="sig-head"><h2 id="arcade-title"${t.a}>${t.h}</h2></div>
  <ul class="tiles">${p.tiles.map((id) => { const name = p.tileNames[id] || id, lens = lensHref[id]; const inner = `${img(tileSrc(id), { root, alt: '' })}<span>${esc(name)}</span>${lens ? `<small${oh.a}>${oh.h}</small>` : ''}`; return id === 'wordle' ? wordTile(inner) : `<li${lens ? ' class="lens-tile"' : ''}>${lens ? `<a href="${lens}">${inner}</a>` : inner}</li>`; }).join('')}</ul>
</div></section>`;
  }
  if (p.rack) {
    const t = T('rack.title');
    const groups = ['horizon', 'telemetry', 'wit', 'systems', 'arcade'];
    const alts = Object.fromEntries((p.gallery || []).map((g, i) => [g.split('/').pop().replace(/\.webp$/, ''), (p.shotAlts || [])[i] || '']));
    return `<section class="sig rack" aria-labelledby="rack-title"><div class="wrap">
  <div class="sig-head"><h2 id="rack-title"${t.a}>${t.h}</h2></div>
  ${p.rack.map((faces, gi) => { const g = T(`rack.group_${groups[gi]}`); return `<div class="rack-group"><h3${g.a}>${g.h}</h3><div class="rack-row n${faces.length}">${faces.map((n) => `<figure>${img(`assets/helm2/${n}.webp`, { root, alt: alts[n] })}</figure>`).join('')}</div></div>`; }).join('')}
</div></section>`;
  }
  if (p.eras) {
    const t = T('museum.title');
    return `<section class="sig museum" aria-labelledby="museum-title"><div class="wrap">
  <div class="sig-head"><h2 id="museum-title"${t.a}>${t.h}</h2></div>
  <div class="eras">
    <div class="era-stage">${p.eras.map(([id], i) => img(`assets/worlds/long-now-${id}.webp`, { root, alt: (p.shotAlts || [])[i] || '', cls: `era era-${id}`, lazy: i !== 0 })).join('')}</div>
    <fieldset class="era-dial"><legend class="sr-only">Era</legend>${p.eras.map(([id, label], i) => `<label><input type="radio" name="era" value="${id}"${i === 0 ? ' checked' : ''}><span>${esc(label)}</span></label>`).join('')}</fieldset>
  </div>
</div></section>`;
  }
  if (p.room === 'notebook') {
    const t = T('notebook.title');
    const n = (k) => T(`notebook.node_${k}`);
    return `<section class="sig notebook" aria-labelledby="notebook-title"><div class="wrap">
  <div class="sig-head"><h2 id="notebook-title"${t.a}>${t.h}</h2></div>
  <div class="notebook-grid">
  <div class="schematic">
    <svg viewBox="0 0 720 300" role="img" aria-label="${esc(t.p)}">
      <path class="wire" d="M170 60 C 230 60, 230 150, 290 150" pathLength="1"/><path class="wire" d="M170 150 L290 150" pathLength="1"/><path class="wire" d="M170 240 C 230 240, 230 150, 290 150" pathLength="1"/>
      <path class="wire" d="M470 150 L525 150" pathLength="1"/>
      <path class="wire" d="M380 190 L380 242 L525 242" pathLength="1"/>
      ${[['Claude Code', 60], ['Codex', 150], ['DeepSeek', 240]].map(([name, y]) => `<rect class="node" x="30" y="${y - 24}" width="140" height="48" pathLength="1"/><text x="100" y="${y + 5}" text-anchor="middle">${name}</text>`).join('')}
      <rect class="node hot" x="290" y="110" width="180" height="80" pathLength="1"/>
      <text x="380" y="144" text-anchor="middle"${n('stream').a}><tspan x="380">One AgentEvent</tspan><tspan x="380" dy="22">stream</tspan></text>
      <rect class="node" x="525" y="120" width="180" height="60" pathLength="1"/>
      <text x="615" y="155" text-anchor="middle"${n('ui').a}>${n('ui').h}</text>
      <rect class="node" x="525" y="214" width="180" height="56" pathLength="1"/>
      <text class="small" x="615" y="238" text-anchor="middle"><tspan x="615">PRISM A/B</tspan><tspan x="615" dy="18">two worktrees, one prompt</tspan></text>
      <text class="small muted" x="100" y="282" text-anchor="middle"${n('agents').a}>${n('agents').h}</text>
    </svg>
    <p class="schematic-note"><span${n('race').a}>${n('race').h}</span> <em${n('compare').a}>${n('compare').h}</em></p>
  </div>
  <figure class="notebook-plate">${img(p.gallery[2], { root, alt: (p.shotAlts || [])[2] || '' })}<figcaption>${esc((p.shotAlts || [])[2] || '')}</figcaption></figure>
  </div>
</div></section>`;
  }
  return '';
}

// ── screenshot portfolios: metadata is separate from signature-module gallery indexes ─────
const portfolioOf = (p) => {
  const candidates = Array.isArray(p.portfolio) ? p.portfolio : (p.gallery || []).map((src, i) => ({ src, alt: (p.shotAlts || [])[i] || '', caption: (p.shotAlts || [])[i] || '' }));
  const seen = new Set();
  return candidates.filter((shot) => {
    if (!shot || !validAsset(shot.src) || !has(shot.src) || seen.has(shot.src)) return false;
    seen.add(shot.src); return true;
  });
};
const imageGallery = ({ shots, title, id }, root = '', detail = false) => {
  if (!shots.length) return '';
  return `<div class="portfolio-gallery" data-gallery${ANNOTATE ? ' data-gallery-edit' : ''} data-gallery-title="${esc(title)}">
  <div class="gallery-topline"><p${T('gallery.hint').a}>${T('gallery.hint').h}</p>
    <div class="gallery-controls"><button type="button" class="btn gallery-arrow" data-gallery-prev aria-controls="${id}" aria-label="${esc(T('gallery.previous').p)}" disabled>←</button><output data-gallery-count aria-live="polite" aria-atomic="true">1 / ${shots.length}</output><button type="button" class="btn gallery-arrow" data-gallery-next aria-controls="${id}" aria-label="${esc(T('gallery.next').p)}"${shots.length < 2 ? ' disabled' : ''}>→</button></div>
  </div>
  <ol class="gallery-track" id="${id}" tabindex="0" aria-label="${esc(title)} — ${esc(T('gallery.title').p)}">
    ${shots.map((shot, i) => {
      const { w, h } = sizeOf(shot.src), portrait = h > w * 1.1;
      const alt = shot.alt || `${title}, ${i + 1}`, caption = shot.captionKey ? T(shot.captionKey).p : shot.caption || alt;
      return `<li class="gallery-slide${portrait ? ' portrait' : ''}" data-gallery-slide><figure>
      <a class="gallery-image" href="${root}${esc(asset(shot.src))}" data-gallery-open data-width="${w}" data-height="${h}" aria-label="${esc(T('gallery.open').p)} ${i + 1}: ${esc(alt)}">
        ${img(shot.src, { root, alt, lazy: !detail || i > 0, sizesAttr: portrait ? '(max-width: 600px) 72vw, 300px' : '(max-width: 600px) 84vw, (max-width: 1240px) 78vw, 960px' })}
        <span class="gallery-expand" aria-hidden="true">↗</span>
      </a>
      <figcaption><span class="gallery-image-number" aria-hidden="true">${String(i + 1).padStart(2, '0')}</span><span data-gallery-caption><span${shot.captionKey ? T(shot.captionKey).a : ''}>${esc(caption)}</span>${shot.evidence ? `<span class="gallery-evidence">${esc(shot.evidence)}</span>` : ''}</span></figcaption>
    </figure></li>`;
    }).join('\n')}
  </ol>
</div>`;
};
const portfolioGallery = (p, root = '', detail = false) => imageGallery({ shots: portfolioOf(p), title: plain(work(p.slug, 'title')), id: `portfolio-${p.slug}` }, root, detail);
const imageViewer = () => ANNOTATE ? '' : `<dialog class="image-viewer" id="image-viewer" aria-labelledby="viewer-title" aria-describedby="viewer-caption" data-loading="${esc(T('gallery.loading').p)}" data-error="${esc(T('gallery.error').p)}">
  <div class="viewer-head"><h2 id="viewer-title">${T('gallery.title').h}</h2><button class="btn" type="button" data-viewer-close autofocus>${T('gallery.close').h} <span aria-hidden="true">×</span></button></div>
  <div class="viewer-stage" data-viewer-stage></div>
  <p class="viewer-status" data-viewer-status role="status" hidden></p>
  <div class="viewer-foot"><p id="viewer-caption"></p><div class="viewer-controls"><button class="btn gallery-arrow" type="button" data-viewer-prev aria-label="${esc(T('gallery.previous').p)}">←</button><output data-viewer-count aria-live="polite" aria-atomic="true"></output><button class="btn gallery-arrow" type="button" data-viewer-next aria-label="${esc(T('gallery.next').p)}">→</button><a class="link" href="#main" data-viewer-full>${T('gallery.full').h}</a></div></div>
</dialog>`;
// Evidence-backed additions live separately from the owner's authored work-page copy.
const storyOf = (p) => {
  const fields = ['focus', 'contribution', 'outcome', 'evidence'];
  const hasWord = (key) => typeof W[p.slug]?.[`story.${key}`] === 'string' && W[p.slug][`story.${key}`].trim();
  const word = (key) => P(p.slug, `story.${key}`);
  if (!Array.isArray(p.story?.decisions) || !fields.every(hasWord)) return null;
  const decisions = [...new Set(p.story.decisions)].filter((id) => Number.isInteger(id) && id >= 1 && id <= 3 && hasWord(`decision.${id}.title`) && hasWord(`decision.${id}.text`))
    .map((id) => ({ title: word(`decision.${id}.title`), text: word(`decision.${id}.text`) }));
  return decisions.length ? { ...Object.fromEntries(fields.map((key) => [key, word(key)])), decisions } : null;
};
const projectStory = (p) => {
  const story = storyOf(p);
  if (!story) return '';
  return `<section class="project-story wrap" id="engineering-story" aria-labelledby="story-heading">
    <div class="story-heading"><p class="eyebrow"${T('story.title').a}>${T('story.title').h}</p><h2 id="story-heading"${story.focus.a}>${story.focus.h}</h2><span class="story-evidence"${story.evidence.a}>${story.evidence.h}</span></div>
    <div class="story-body"><div class="story-contribution"><h3${T('story.contribution').a}>${T('story.contribution').h}</h3><p${story.contribution.a}>${story.contribution.h}</p></div>
    <div class="story-decisions"><h3${T('story.decisions').a}>${T('story.decisions').h}</h3><ol>${story.decisions.map((item) => `<li><h4${item.title.a}>${item.title.h}</h4><p${item.text.a}>${item.text.h}</p></li>`).join('')}</ol></div>
    <div class="story-outcome"><h3${T('story.outcome').a}>${T('story.outcome').h}</h3><p${story.outcome.a}>${story.outcome.h}</p>${portfolioOf(p).length ? `<a class="link" href="#portfolio-${p.slug}"${T('story.gallery').a}>${T('story.gallery').h} ↑</a>` : ''}</div></div>
  </section>`;
};
const appIcon = (p, cls) => `<img class="${cls}" src="${esc(p.appIcon)}-192.png" width="64" height="64" loading="lazy" decoding="async" alt="">`;
const portfolioChapter = (p, index, isOff = false) => {
  const title = P(p.slug, 'title'), sub = P(p.slug, 'subtitle'), st = status(p), tl = typeLine(p);
  const story = storyOf(p);
  return `<article class="project-chapter feature${off(isOff)}" data-slug="${p.slug}" data-room="${p.room || 'cabinet'}" style="${hue(p.beam)}">
  <div class="chapter-heading">${p.appIcon ? appIcon(p, 'chapter-icon') : `<span class="chapter-number" aria-hidden="true">${String(index + 1).padStart(2, '0')}</span>`}<div class="chapter-name"><p class="typeline"${tl.a}>${tl.h}</p><h3><a href="${href(p)}"${title.a}>${title.h}</a></h3><p class="chapter-stack">${(p.stack || []).slice(0, 4).map(esc).join(' · ')}</p></div><div class="chapter-description"><p${sub.a}>${sub.h}</p><p class="access"><span class="plaque status"${st.a}>${st.h}</span><a class="link" href="${href(p)}"${T('selected.read_more').a}>${T('selected.read_more').h}</a>${accessLinks(p)}</p></div></div>
  ${portfolioGallery(p) || `<a class="chapter-fallback" href="${href(p)}">${doorModule(p)}</a>`}
  ${story ? `<div class="chapter-story"><p${story.focus.a}>${story.focus.h}</p><a class="link" href="${href(p)}#engineering-story"${T('story.read').a}>${T('story.read').h} →</a></div>` : ''}
</article>`;
};

// ── home: principal works (doors) ───────────────────────────────────────────────────────────
const door = (p, isOff = false) => {
  const title = P(p.slug, 'title'), sub = P(p.slug, 'subtitle'), st = status(p), tl = typeLine(p);
  return `<article class="door feature${off(isOff)}" data-slug="${p.slug}" data-room="${p.room || 'cabinet'}" style="${hue(p.beam)}">
  <a class="door-media" href="${href(p)}" tabindex="-1" aria-hidden="true">${doorModule(p)}</a>
  <div class="door-text">
    <p class="typeline"><i></i><span${tl.a}>${tl.h}</span></p>
    <h3><a href="${href(p)}"${title.a}>${title.h}</a></h3>
    <p class="sub"${sub.a}>${sub.h}</p>
    ${factList(p.doorFacts ? factRows(p.slug).filter((_, i) => p.doorFacts.includes(i)) : factRows(p.slug, [], 2), 'small')}
    <p class="access"><span class="plaque status"${st.a}>${st.h}</span><a class="link" href="${href(p)}"${T('selected.read_more').a}>${T('selected.read_more').h}</a>${accessLinks(p)}</p>
  </div>
</article>`;
};

// ── home: the register (ledger) ─────────────────────────────────────────────────────────────
// Row thumbnails are 72×48 boxes: use <cover>-thumb.webp when it exists, so the register doesn't pull full-size covers.
// Make one with: convert <cover>.webp -strip -resize '320x200^' -define webp:method=6 <cover>-thumb.webp
const thumbOf = (src) => { const t = src.replace(/\.webp$/, '-thumb.webp'); return t !== src && has(t) ? t : src; };
// data-seek: what the seek line matches besides the visible title, subtitle, wing and status (projects.json `aliases`,
// the full stack, the type line, the wing's short name). data-related: the record's Threads, lit on hover or focus.
const seekWords = (p) => [...(p.aliases || []), ...(p.stack || []), W[p.slug].tag ? plain(work(p.slug, 'tag')) : '', beamById[p.beam]?.short || ''].filter(Boolean).join(' ');
const threadSlugs = (p) => (p.related || []).filter((s) => bySlug[s] && shown.includes(bySlug[s])).join(' ');
const row = (p) => {
  const title = P(p.slug, 'title'), sub = P(p.slug, 'subtitle'), st = status(p), tl = typeLine(p);
  const links = accessOf(p);
  const thumb = p.appIcon ? appIcon(p, 'row-thumb app-icon') : p.cover ? img(thumbOf(p.cover), { cls: 'row-thumb', alt: '', sizesAttr: '72px' }) : '<span class="row-thumb blank" aria-hidden="true"></span>';
  const rel = threadSlugs(p);
  return `<div class="row card${off(p.hidden)}" data-slug="${p.slug}" data-beam="${p.beam}" data-group="${tierOf(p)}" data-seek="${esc(seekWords(p))}"${rel ? ` data-related="${rel}"` : ''} style="${hue(p.beam)}">
    <span class="row-tick" aria-hidden="true"></span>
    ${thumb}
    <span class="row-record"><a class="row-link" href="${href(p)}"${title.a}>${title.h}</a><em${sub.a}>${sub.h}</em></span>
    <span class="row-wing"><span${beamLabel(p.beam).a}>${beamLabel(p.beam).h}</span></span>
    <span class="row-stack">${(p.stack || []).slice(0, 3).map(esc).join(' · ')}</span>
    <span class="row-status"><span${st.a}>${st.h}</span></span>
    <span class="row-access">${links.length ? links.map((l) => `<a href="${esc(l.href)}">${T(accessLabel[l.kind]).h}${l.external ? arrow : ''}</a>`).join('') : `<span class="muted"${T('access.private').a}>${T('access.private').h}</span>`}</span>
  </div>`;
};

function ledger() {
  const groups = [['principal', 'work.group_principal'], ['records', 'work.group_records'], ['cabinet', 'work.group_cabinet']];
  const list = ANNOTATE ? projects.filter((p) => !isTodo(p)) : shown;
  const drafting = projects.filter((p) => p.hidden && (isTodo(p) || !p.cover)).filter((p) => !/decree|sidepanel/.test(p.slug));
  const cols = ['work.col_record', 'work.col_wing', 'work.col_stack', 'work.col_status', 'work.col_access'].map((k) => T(k));
  // The seek line heads the ledger. It is display:none until site.js runs (.js), so without JS nothing is promised.
  const [sl, sh, sn] = ['seek.label', 'seek.hint', 'seek.none'].map((key) => T(key));
  return `<div class="ledger" id="grid" data-ledger>
  <div class="seek" role="search">
    <label for="seek"${sl.a}>${sl.h}</label>
    <span class="seek-field"><input id="seek" type="search" autocomplete="off" autocapitalize="off" spellcheck="false" enterkeyhint="go" placeholder="${esc(T('seek.placeholder').p)}" aria-describedby="seek-hint" aria-keyshortcuts="/"><kbd aria-hidden="true">/</kbd></span>
    <p class="seek-hint" id="seek-hint"${sh.a}>${sh.h}</p>
  </div>
  <div class="ledger-head" aria-hidden="true"><span></span><span></span>${cols.map((c) => `<span${c.a}>${c.h}</span>`).join('')}</div>
  ${groups.map(([g, key]) => { const rows = list.filter((p) => tierOf(p) === g); if (!rows.length) return ''; const gt = T(key); return `<div class="ledger-group" data-group="${g}"><h3${gt.a}>${gt.h}</h3>${rows.map(row).join('')}</div>`; }).join('\n')}
  <p class="seek-none" hidden${sn.a}>${sn.h}</p>
  ${drafting.length ? `<p class="drafting"><span${T('work.drafting').a}>${T('work.drafting').h}</span>: ${drafting.map((p) => inline(work(p.slug, 'title'))).join(' · ')}</p>` : ''}
</div>`;
}

// The Wordgame tile on the Prismet page carries a one-line note: where today's word comes from. Without JS the note is
// simply on the page; site.js turns the tile into a button (aria-expanded) that shows and hides it. The route is text.
function wordTile(inner) {
  const hint = T('arcade.note_hint'), note = T('arcade.note_wordgame');
  return `<li class="word-tile" data-note="word-note">${inner}<small${hint.a}>${hint.h}</small></li><li class="tile-note" id="word-note"><p${note.a}>${note.h.replace('prismet.xyz/api/wordle', '<code>prismet.xyz/api/wordle</code>')}</p></li>`;
}

// ── home: skills from the stacks of the shown projects, each linked to its evidence ─────────
function skills() {
  const list = (data.skills || []).map(([s, slug]) => [s, bySlug[slug]]).filter(([, p]) => p && shown.includes(p));
  return `<ul class="skills">${list.map(([s, p]) => `<li><a href="${href(p)}">${esc(s)}</a><small>${inline(work(p.slug, 'title'))}</small></li>`).join('')}</ul>`;
}

const GIGS = [['mc-plugin', 'minecraft'], ['mc-server', 'minecraft'], ['ios-app', 'apps'], ['web-tool', 'web'], ['ai-agents', 'ai'], ['linux-desktop', 'desktop']];
const tileFor = { 'steam-rewind': 'steamrewind', 'debt-clock': 'debtclock', 'uncle-scam': 'unclescam' };
const k = (key, vars) => T(key, vars);
// Original generated ornaments frame the page; project evidence and editable structure stay untouched.
const opticalRail = () => `<div class="optical-rail" aria-hidden="true">${img('assets/magic/enchanted-optics.webp', { alt: '', cls: 'magic-fragment', sizesAttr: '(max-width: 600px) 180px, 240px' })}</div>`;
const heroOptics = () => `<div class="hero-optics" aria-hidden="true">
  <div class="optic-depth">${img('assets/magic/enchanted-optics.webp', { alt: '', cls: 'hero-crystal', lazy: false, sizesAttr: '(max-width: 600px) 320px, 500px' })}</div>
  <svg class="hero-prism" viewBox="0 0 360 240" width="360" height="240" aria-hidden="true" focusable="false">
    <defs><radialGradient id="hero-prism-light"><stop stop-color="var(--ai-ink)" stop-opacity=".28"/><stop offset="1" stop-color="var(--ai-ink)" stop-opacity="0"/></radialGradient></defs>
    <g class="hero-prism-core">
      <circle cx="170" cy="126" r="92" fill="url(#hero-prism-light)"/>
      <path class="hero-entry-beam" d="M12 132H132"/>
      <g class="hero-prism-fan">
        <path d="M208 132 336 78V94Z" fill="#EF6573"/>
        <path d="M208 132 336 94V110Z" fill="#F4A24D"/>
        <path d="M208 132 336 110V126Z" fill="#E7CA65"/>
        <path d="M208 132 336 126V142Z" fill="#69BB84"/>
        <path d="M208 132 336 142V158Z" fill="#64A2DA"/>
        <path d="M208 132 336 158V174Z" fill="#A27CDE"/>
        <path d="M208 132 336 94M208 132 336 110M208 132 336 126M208 132 336 142M208 132 336 158" fill="none" stroke="var(--ground)" stroke-width=".65" opacity=".45"/>
        <path class="hero-refraction-edge" d="M208 132 336 78"/>
      </g>
      <path class="hero-prism-glass" d="M170 66 230 170H110Z"/>
      <path class="hero-prism-facet" d="M170 66V170H230Z"/>
      <path class="hero-entry-beam interior" d="M132 132H208"/>
    </g>
  </svg>
</div>`;
const sec = (id, attrs, inner) => (hiddenSections.has(id) && !ANNOTATE ? '' :
  `<section id="${id}" data-section="${id}" class="home-section${off(hiddenSections.has(id))}" ${attrs}>${inner}</section>`);

const SECTIONS = {
  selected: () => sec('selected', 'aria-labelledby="selected-title"', `<div class="wrap">
  <div class="sec-head"><h2 id="selected-title"${k('selected.title_new').a}>${k('selected.title_new').h}</h2></div>
  <div class="doors portfolio-chapters">
  ${featuredSlugs.map((s, i) => portfolioChapter(bySlug[s], i)).join('\n')}
  ${PREVIEW ? projects.filter((p) => !featuredSlugs.includes(p.slug) && !isTodo(p) && !p.hidden).map((p, i) => portfolioChapter(p, featuredSlugs.length + i, true)).join('\n') : ''}
  </div>
</div>`),
  work: () => sec('work', 'aria-labelledby="work-title"', `<div class="wrap">
  <div class="sec-head"><h2 id="work-title"${k('work.title').a}>${k('work.title').h}</h2>
    <p class="count" role="status" data-count-template="${esc(site('work.count'))}" data-total="${shown.length}"${k('work.count').a}>${inline(site('work.count'), { shown: shown.length, total: shown.length })}</p></div>
  <div class="filters" role="group" aria-label="Filter by wing">
    <button class="chip" type="button" data-filter="all" aria-pressed="true" style="--h:var(--brass)"><i></i><span${k('work.filter_all').a}>${k('work.filter_all').h}</span></button>
    ${SPECTRUM.map((id) => { const b = beamLabel(id), n = shown.filter((p) => p.beam === id).length; return `<button class="chip" type="button" data-filter="${id}" aria-pressed="false" style="--h:var(--${id})"><i></i><span class="long"${b.a}>${b.h}</span><span class="short">${esc(beamById[id]?.short || plain(site(`beam.${id}`)))}</span><small>${n}</small></button>`; }).join('')}
  </div>
  ${ledger()}
</div>`),
  plate: () => sec('plate', 'aria-labelledby="minecraft-gallery-title"', `<div class="wrap minecraft-gallery">
  <div class="sec-head"><div><p class="eyebrow"${k('plate.gallery_eyebrow').a}>${k('plate.gallery_eyebrow').h}</p><h2 id="minecraft-gallery-title"${k('plate.gallery_title').a}>${k('plate.gallery_title').h}</h2></div><a class="link" href="#minecraft" data-beam="minecraft">${beamLabel('minecraft').h} →</a></div>
  ${imageGallery({ id: 'minecraft-build-gallery', title: T('plate.gallery_title').p, shots: (data.plateGallery?.shots || []).filter((shot) => validAsset(shot.src) && has(shot.src)) })}
</div>`),
  lenses: () => sec('lenses', 'aria-labelledby="lenses-title"', `<div class="wrap">
  <div class="sec-head"><div><h2 id="lenses-title"${k('lenses.title').a}>${k('lenses.title').h}</h2><p${k('lenses.intro').a}>${k('lenses.intro').h}</p></div>${opticalRail()}</div>
  <div class="lenses">${lenses.map((l) => { const t = k(`lens.${l.id}.title`), d = k(`lens.${l.id}.blurb`); return `<a class="lens" href="${esc(l.href)}">
    ${img('assets/prismet/tiles/' + tileFor[l.id] + '.webp', { alt: '', sizesAttr: '64px' })}
    <span class="lens-text"><span class="plaque live"${k('lenses.live').a}>${k('lenses.live').h}</span><h3${t.a}>${t.h}</h3><p${d.a}>${d.h}</p></span></a>`; }).join('')}</div>
</div>`),
  about: () => sec('about', 'aria-labelledby="about-title"', `<div class="wrap about">
  <div class="about-text">
    <h2 id="about-title"${k('about.title').a}>${k('about.title').h}</h2>
    <div class="prose">
      ${ABOUT_PARAS.map((key) => `<p${k(key).a}>${k(key).h}</p>`).join('\n      ')}
    </div>
    <h3 class="skills-title"${k('about.skills_title').a}>${k('about.skills_title').h}</h3>
    ${skills()}
  </div>
  <div class="hire" id="hire">
    <h3${k('hire.title').a}>${k('hire.title').h}</h3>
    <ul class="hire-list">${GIGS.map(([id, h]) => { const t = k(`hire.${id}.title`), s = k(`hire.${id}.sub`); return `<li style="--h:var(--${h})"><i></i><span><span${t.a}>${t.h}</span><small${s.a}>${s.h}</small></span></li>`; }).join('')}</ul>
    <h4${k('hire.doors_title').a}>${k('hire.doors_title').h}</h4>
    <ul class="doors-list">
      <li><a href="${esc(owner.itch)}"><strong>itch.io</strong><span${k('hire.door_itch').a}>${k('hire.door_itch').h}</span>${arrow}</a></li>
      <li><a href="${esc(owner.linkedin)}"><strong>LinkedIn</strong><span${k('hire.door_linkedin').a}>${k('hire.door_linkedin').h}</span>${arrow}</a></li>
      <li><a href="${esc(owner.github)}"><strong>GitHub</strong><span${k('hire.door_github').a}>${k('hire.door_github').h}</span>${arrow}</a></li>
      <li><a href="${esc(owner.fiverr)}"><strong>Fiverr</strong><span${k('hire.door_fiverr').a}>${k('hire.door_fiverr').h}</span>${arrow}</a></li>
    </ul>
    <a class="btn primary" href="${esc(owner.fiverr)}"${k('hire.cta').a}>${k('hire.cta').h}</a>
  </div>
</div>`),
};

// What a library section may use from this page: the image helper, the doors, the records.
const sectionCtx = (top) => ({ esc, img, has, ed, door, bySlug, shown, featured: featuredSlugs.map((slug) => bySlug[slug]), top, editing: ANNOTATE });
const homeSection = (id) => {
  const s = HOME_CUSTOM.find((x) => x.id === id);
  return !s || (hiddenSections.has(id) && !ANNOTATE) ? '' : renderSection({ ...s, hidden: hiddenSections.has(id) }, 'home', sectionCtx(false));
};

// The editor starts from this; "apply my edits" writes its changes back into projects.json.
const layoutState = {
  sections: sectionOrder, hiddenSections: [...hiddenSections],
  order: projects.map((p) => p.slug), featured: featuredSlugs,
  wide: [], hidden: projects.filter((p) => p.hidden).map((p) => p.slug),
  names: Object.fromEntries(projects.map((p) => [p.slug, plain(work(p.slug, 'title'))])),
};


// ── margin instruments: the wizard's margin notes beside the column, shown only where a wide window leaves room ──
// Two tall ornaments, one per side, in the site's own vocabulary but with a hand's texture rather than a plotter's:
// ink lines wobble through a turbulence displacement, shards are grainy watercolour washes with soft violet mist
// behind them, glints bloom, rings are ruled twice, dots are placed one by one, and a faint paper grain sits over the
// band. Everything is drawn from the tokens, so day mode follows; no raster, no text, no request. The CSS hides the
// panels under 1400px, scales them with the margin, draws them once and drifts the shard layers with the scroll.
const marginArt = () => {
  const prng = (seed) => () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  const f1 = (n) => +n.toFixed(1);
  const side = (id, seed, spec) => {
    const R = prng(seed), j = (v, a) => f1(v + (R() - .5) * 2 * a);
    const defs = `<defs>
<filter id="${id}-ink" x="-20%" y="-4%" width="140%" height="108%" color-interpolation-filters="sRGB"><feTurbulence type="fractalNoise" baseFrequency=".028" numOctaves="3" seed="${seed}" result="n"/><feDisplacementMap in="SourceGraphic" in2="n" scale="4.6" xChannelSelector="R" yChannelSelector="G"/><feGaussianBlur stdDeviation=".24"/></filter>
<filter id="${id}-wash" x="-30%" y="-30%" width="160%" height="160%" color-interpolation-filters="sRGB"><feTurbulence type="fractalNoise" baseFrequency=".06" numOctaves="4" seed="${seed + 3}" result="n"/><feDisplacementMap in="SourceGraphic" in2="n" scale="5" xChannelSelector="R" yChannelSelector="B" result="d"/><feTurbulence type="fractalNoise" baseFrequency=".9" numOctaves="2" seed="${seed + 7}" result="g"/><feColorMatrix in="g" type="luminanceToAlpha" result="l"/><feComponentTransfer in="l" result="ga"><feFuncA type="linear" slope="2.4" intercept=".2"/></feComponentTransfer><feComposite in="d" in2="ga" operator="in" result="grainy"/><feGaussianBlur in="d" stdDeviation="1.6" result="bleed"/><feMerge><feMergeNode in="bleed"/><feMergeNode in="grainy"/></feMerge></filter>
<filter id="${id}-glow" x="-150%" y="-150%" width="400%" height="400%"><feGaussianBlur stdDeviation="2.4" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter>
<filter id="${id}-mist" x="-60%" y="-40%" width="220%" height="180%"><feGaussianBlur stdDeviation="9"/></filter>
<filter id="${id}-grain" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency=".8" numOctaves="2" seed="${seed + 11}"/><feColorMatrix type="saturate" values="0"/></filter>
<linearGradient id="${id}-glass" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="var(--ink)" stop-opacity=".38"/><stop offset=".42" stop-color="var(--ai-ink)" stop-opacity=".26"/><stop offset="1" stop-color="var(--ai)" stop-opacity=".58"/></linearGradient>
<radialGradient id="${id}-halo"><stop offset="0" stop-color="var(--ai-ink)" stop-opacity=".34"/><stop offset="1" stop-color="var(--ai-ink)" stop-opacity="0"/></radialGradient>
<radialGradient id="${id}-spark"><stop offset="0" stop-color="var(--lantern)" stop-opacity=".85"/><stop offset=".38" stop-color="var(--lantern)" stop-opacity=".22"/><stop offset="1" stop-color="var(--lantern)" stop-opacity="0"/></radialGradient>
<linearGradient id="${id}-fade" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity="0"/><stop offset=".1" stop-color="#fff"/><stop offset=".9" stop-color="#fff"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient>
<mask id="${id}-band"><rect width="240" height="1400" fill="url(#${id}-fade)"/></mask>
</defs>`;
    const ink = `filter="url(#${id}-ink)"`, wash = `filter="url(#${id}-wash)"`, glow = `filter="url(#${id}-glow)"`, mist = `filter="url(#${id}-mist)"`;
    // the ruled margin: one pen pass, then a lighter second pass a hair to the side, ticks of uneven length
    const ticks = []; for (let y = 70; y <= 1330; y += 35) ticks.push(`M${j(y % 175 === 0 ? 206 : 214, 1.2)} ${j(y, .6)}H${j(222, .5)}`);
    const rail = `<g class="ma-rail-g" ${ink}><path class="ma-rail" pathLength="1" d="M222 48V1352"/><path class="ma-rail second" pathLength="1" d="M${j(223.5, .4)} ${j(60, 6)}V${j(1340, 6)}"/><path class="ma-ticks" d="${ticks.join('')}"/><path class="ma-term" d="M222 32l5 8-5 8-5-8zM222 1352l5 8-5 8-5-8z"/></g>`;
    // filaments: a wide violet mist, the thread itself, and a thinner companion
    const fil = `M${j(152, 10)} ${j(56, 8)}C${j(62, 16)} ${j(256, 20)} ${j(232, 16)} ${j(418, 20)} ${j(122, 14)} ${j(640, 20)}S${j(42, 16)} ${j(982, 20)} ${j(172, 14)} ${j(1182, 20)} ${j(98, 12)} ${j(1330, 16)} ${j(130, 10)} ${j(1382, 8)}`;
    const fil2 = `M${j(168, 10)} ${j(84, 8)}C${j(94, 16)} ${j(282, 20)} ${j(240, 16)} ${j(446, 20)} ${j(142, 14)} ${j(664, 20)}S${j(74, 16)} ${j(1004, 20)} ${j(192, 14)} ${j(1204, 20)}`;
    const filaments = `<path class="ma-mist-line" ${mist} d="${fil}"/><g ${ink}><path class="ma-fil" pathLength="1" d="${fil}"/><path class="ma-fil thin" pathLength="1" d="${fil2}"/></g>`;
    // soft violet weather behind the clusters
    const clouds = spec.clouds.map(([x, y, rx, ry]) => `<ellipse class="ma-cloud" ${mist} cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="url(#${id}-halo)"/>`).join('');
    // a shard: mist behind, a grainy wash of glass, an inked edge, one brass highlight, one facet line
    const shard = (x, y, h, rot, i) => { const w = h * .42, t = w * .6, a = h / 2, hw = w / 2, k = h * .05;
      const p = [[0, -a], [hw, -a + t], [hw * 1.06, a - t], [0, a], [-hw, a - t], [-hw * .94, -a + t]].map(([px, py]) => `${j(px, k)} ${j(py, k)}`);
      return `<g class="ma-shard" style="--i:${i}" transform="translate(${x} ${y}) rotate(${rot})"><circle class="ma-shard-mist" ${mist} r="${f1(h * .8)}" fill="url(#${id}-halo)"/><path class="ma-glass" ${wash} fill="url(#${id}-glass)" d="M${p.join('L')}Z"/><path class="ma-edge-ink" ${ink} d="M${p.join('L')}Z"/><path class="ma-edge" ${ink} d="M${p[0]}L${p[5]}L${p[4]}"/><path class="ma-facet" ${ink} d="M${p[0]}L${j(0, 1)} ${j(a, 1)}"/><path class="ma-hatch" ${ink} d="${[.15, .4, .65].map((q) => `M${j(-hw * .7, 1)} ${j(a - t - (a * 2 - t * 2) * q, 1)}L${j(hw * .2, 1)} ${j(a - t - (a * 2 - t * 2) * q - h * .18, 1)}`).join('')}"/></g>`; };
    // a glint: a bloom of lantern light under a small four-point star
    const glint = (x, y, r, i) => `<g class="ma-glint" style="--i:${i}"><circle cx="${x}" cy="${y}" r="${f1(r * 1.9)}" fill="url(#${id}-spark)"/><path class="ma-star" ${glow} d="M${x} ${y - r}Q${x} ${y} ${x + r} ${y}Q${x} ${y} ${x} ${y + r}Q${x} ${y} ${x - r} ${y}Q${x} ${y} ${x} ${y - r}Z"/></g>`;
    const layer = (cls, shards, glints, from) => `<g class="${cls}">${shards.map((p, k) => shard(...p, from + k)).join('')}${glints.map((p, k) => glint(...p, from + shards.length + k)).join('')}</g>`;
    // the prized artifact: a prism inside a twice-ruled ring of hand-placed dots, splitting one beam into the six wings
    const sigil = (x, y) => { const dots = []; for (let k = 0; k < 14; k++) { const a = k * Math.PI / 7 + R() * .2, r = 58 + (R() - .5) * 3; dots.push(`<circle cx="${f1(r * Math.cos(a))}" cy="${f1(r * Math.sin(a))}" r="${f1(1.1 + R() * 1.1)}"/>`); }
      return `<g class="ma-sigil" transform="translate(${x} ${y})"><circle ${mist} r="52" fill="url(#${id}-halo)"/><g ${ink}><circle class="ma-ring" r="44" pathLength="1"/><circle class="ma-ring second" r="${j(45.6, .4)}" cx="${j(0, 1)}" cy="${j(0, 1)}" pathLength="1"/></g><g class="ma-dots">${dots.join('')}</g><path class="ma-beam" ${ink} d="M-78 ${j(6, 1)}C${j(-50, 4)} ${j(5, 2)} ${j(-30, 4)} ${j(6, 2)} -14 6"/><path class="ma-prism" ${wash} fill="url(#${id}-glass)" d="M${j(0, 1)} ${j(-26, 1)} ${j(24, 1)} ${j(16, 1)}H${j(-24, 1)}Z"/><path class="ma-prism-ink" ${ink} d="M0-26 24 16H-24Z"/><path class="ma-prism-facet" ${ink} d="M0-26V16"/><g class="ma-fan" ${glow}>${['desktop', 'apps', 'worlds', 'minecraft', 'web', 'ai'].map((b, k) => `<path class="b-${b}" d="M16 4Q${j(44, 3)} ${j(2 + (k - 2.5) * 3, 2)} ${j(76, 5)} ${-17 + k * 7}"/>`).join('')}</g></g>`; };
    // a star chart: a handful of stars joined by faint pencil lines, one of them bright
    const chart = (x, y) => { const pts = []; for (let k = 0; k < 7; k++) pts.push([j(0, 34), j(0, 44)]);
      const lines = pts.slice(1).map((p, k) => `M${pts[k][0]} ${pts[k][1]}L${p[0]} ${p[1]}`).join('') + `M${pts[6][0]} ${pts[6][1]}L${pts[2][0]} ${pts[2][1]}`;
      return `<g class="ma-chart" transform="translate(${x} ${y})"><path class="ma-chart-line" ${ink} d="${lines}"/>${pts.map(([px, py], k) => `<circle class="ma-dot" cx="${px}" cy="${py}" r="${f1(1 + R() * 1.2)}"/>`).join('')}<circle class="ma-chart-bright" cx="${pts[3][0]}" cy="${pts[3][1]}" r="7" fill="url(#${id}-spark)"/></g>`; };
    // circuit runes: short leads from the rail, ending in a dot or a pad
    const traces = `<g class="ma-trace" ${ink}>${spec.traces.map(([y1, x1, y2, x2, pad]) => `<path d="M222 ${y1}H${x1}V${y2}H${x2}"/>${pad ? `<rect x="${x2 - 8}" y="${y2 - 4}" width="8" height="8"/>` : `<circle cx="${x2 - 3}" cy="${y2}" r="3"/>`}`).join('')}</g>`;
    // ink spatter and dust
    const dust = []; for (let k = 0; k < 16; k++) dust.push(`<circle cx="${j(120, 110)}" cy="${j(700, 660)}" r="${f1(.5 + R() * 1.3)}"/>`);
    const grain = `<rect class="ma-grain" width="240" height="1400" filter="url(#${id}-grain)" mask="url(#${id}-band)"/>`;
    return defs + grain + clouds + rail + filaments + traces + spec.instruments.map(([kind, x, y]) => (kind === 'sigil' ? sigil(x, y) : chart(x, y))).join('') +
      `<g class="ma-dust">${dust.join('')}</g>` +
      layer('ma-deep', spec.deep[0], spec.deep[1], 0) + layer('ma-mid', spec.mid[0], spec.mid[1], 6) + layer('ma-near', spec.near[0], spec.near[1], 12);
  };
  const left = side('ma-l', 7, {
    clouds: [[70, 230, 60, 130], [150, 760, 56, 150], [60, 1240, 54, 120]],
    traces: [[300, 190, 340, 162, false], [745, 200, 700, 180, false], [1120, 196, 1160, 172, true]],
    instruments: [['sigil', 120, 520], ['chart', 110, 980]],
    deep: [[[90, 400, 30, 10], [70, 880, 26, -8], [180, 1310, 28, 6]], [[190, 205, 5], [140, 470, 5], [45, 1010, 5]]],
    mid: [[[170, 250, 22, 20], [40, 640, 18, -30], [130, 1100, 36, 22]], [[100, 130, 7], [75, 590, 6], [95, 1350, 6]]],
    near: [[[60, 180, 44, -18], [160, 760, 50, 14], [50, 1260, 20, -15]], [[30, 330, 9], [150, 1220, 9], [200, 840, 8]]],
  });
  const right = side('ma-r', 19, {
    clouds: [[80, 300, 58, 140], [140, 900, 60, 150], [70, 1300, 50, 110]],
    traces: [[200, 198, 236, 176, true], [520, 194, 560, 162, false], [1060, 204, 1100, 180, false]],
    instruments: [['chart', 112, 430], ['sigil', 118, 900]],
    deep: [[[95, 120, 26, -6], [62, 820, 22, 10], [175, 1360, 26, -4]], [[195, 300, 5], [135, 610, 5], [50, 1090, 5]]],
    mid: [[[165, 330, 20, -22], [45, 560, 30, 24], [140, 1020, 34, -16]], [[105, 160, 6], [60, 760, 7], [180, 1250, 6]]],
    near: [[[70, 240, 46, 16], [150, 700, 40, -12], [60, 1180, 24, 20]], [[40, 420, 9], [190, 960, 8], [120, 1300, 9]]],
  });
  const panel = (cls, inner, mirror) => `<div class="margin-art ${cls}" aria-hidden="true"><svg viewBox="0 0 240 1400" width="240" height="1400" focusable="false">${mirror ? `<g transform="translate(240 0) scale(-1 1)">${inner}</g>` : inner}</svg></div>`;
  return panel('left', left, false) + panel('right', right, true);
};

const indexBody = `${bar()}
${marginArt()}
<main id="main" class="portfolio-home"${ANNOTATE ? '' : ' data-optical-motion'}>
<section class="entrance" aria-labelledby="hero-title"><div class="wrap">
  <div class="entrance-text">
    <p class="plaque brass"${k('hero.eyebrow').a}>${k('hero.eyebrow').h}</p>
    <p class="salute"${k('hero.title').a}>${k('hero.title').h}</p>
    <h1 id="hero-title">${esc(owner.name)}</h1>
    <p class="lede"${k('hero.lede').a}>${k('hero.lede').h}</p>
    <div class="ctas"><a class="btn primary" href="${hiddenSections.has('selected') ? '#work' : '#selected'}"${k('hero.cta_primary').a}>${k('hero.cta_primary').h}</a><a class="btn" href="${esc(owner.linkedin)}"${k('hero.cta_employer').a}>${k('hero.cta_employer').h}</a><a class="link hero-freelance" href="${esc(owner.fiverr)}"${k('hero.cta_secondary').a}>${k('hero.cta_secondary').h}</a></div>
  </div>
  <div class="entrance-visual">${heroOptics()}</div>
  ${plan()}
</div></section>
${sectionOrder.map((id) => (SECTIONS[id] ? SECTIONS[id]() : homeSection(id))).join('\n')}
</main>
${footer()}
${imageViewer()}
${PREVIEW ? `<script type="application/json" id="bz-layout">${JSON.stringify(layoutState).replace(/</g, '\\u003c')}</script>` : ''}
${scripts()}`;

emit('index.html', `<!doctype html><html lang="en"><head>${head({ title: plain(site('page.title')), desc: plain(site('page.description')), url: '' })}</head><body>${indexBody}</body></html>`);

// ── project pages ───────────────────────────────────────────────────────────────────────────
// Plates sit in auto-fill columns of at least 280px with 20px gaps (one, two or three across the .wrap); under 600px
// only tall plates pair up. Wide plates span the row; tall ones stop at 300px.
const PLATE_SIZES = {
  '': '(max-width: 400px) calc(100vw - 32px), (max-width: 630px) 92vw, (max-width: 956px) calc(46vw - 10px), (max-width: 1240px) calc(30.7vw - 13px), 367px',
  wide: WRAP,
  tall: '(max-width: 400px) calc(50vw - 22px), (max-width: 600px) calc(46vw - 6px), 300px',
};
// A frontispiece fills the .wrap but stops at 72vh tall (object-fit: contain), so a tall cover is drawn narrower.
const frontSizes = (src) => {
  if (src.includes('/icons/')) return '(max-width: 352px) calc(100vw - 32px), 320px';
  const { w, h } = sizeOf(src), tall = `calc(72vh * ${(w / h).toFixed(3)})`;
  return `(max-width: 400px) min(calc(100vw - 32px), ${tall}), (max-width: 1240px) min(92vw, ${tall}), min(1128px, ${tall})`;
};
const plates = (p) => {
  const gal = (p.gallery || []);
  if (!gal.length) return '';
  const t = T('project.plates');
  return `<section class="plates" aria-labelledby="plates-title"><div class="wrap">
  <h2 id="plates-title"${t.a}>${t.h}</h2>
  <div class="plate-grid">${gal.map((g, n) => { const { w, h } = sizeOf(g); const alt = (p.shotAlts && p.shotAlts[n]) || `${plain(work(p.slug, 'title'))}, plate ${n + 1}`; const kind = h > w ? 'tall' : w / h > 2.2 ? 'wide' : ''; return `<figure class="${kind}">${img(g, { root: '../', alt, lazy: n > 1, sizesAttr: PLATE_SIZES[kind] })}<figcaption aria-hidden="true">${esc(alt)}</figcaption></figure>`; }).join('')}</div>
</div></section>`;
};

// Case notes: proposed copy (content/site.md, keys bench.* / prismet.* / helm.*) rendered under the summary of the
// three flagships that have it. Each part is optional; a record with only `.why` gets one heading and one paragraph.
const CASE = { bayzyl: 'bench', 'prismet-app': 'prismet', 'the-helm': 'helm' };
const caseNotes = (p) => {
  const pre = CASE[p.slug];
  if (!pre) return '';
  const parts = [['why', 'case.why_title'], ['hard', 'case.hard_title'], ['next', 'case.next_title']]
    .filter(([f]) => `${pre}.${f}` in S)
    .map(([f, h]) => { const t = T(h), b = T(`${pre}.${f}`); return `<h2${t.a}>${t.h}</h2><p${b.a}>${b.h}</p>`; });
  const n = `${pre}.plan_note` in S ? T(`${pre}.plan_note`) : null;
  return parts.length ? `<div class="case">${parts.join('')}${n ? `<p class="plan-note"${n.a}><em>${n.h}</em></p>` : ''}</div>` : '';
};

const threads = (p) => {
  const rel = (p.related || []).map((s) => bySlug[s]).filter((q) => q && shown.includes(q));
  if (!rel.length) return '';
  const t = T('project.threads');
  return `<div class="threads"><h2${t.a}>${t.h}</h2><ul>${rel.map((q) => `<li><a href="${q.slug}.html" style="${hue(q.beam)}"><i></i>${inline(work(q.slug, 'title'))}<small>${inline(work(q.slug, 'subtitle'))}</small></a></li>`).join('')}</ul></div>`;
};

shown.forEach((p, i) => {
  const b = beamLabel(p.beam), s = p.slug;
  const next = shown[(i + 1) % shown.length], prev = shown[(i - 1 + shown.length) % shown.length];
  const title = P(s, 'title'), sub = P(s, 'subtitle'), st = status(p), sum = P(s, 'summary');
  const hl = listItems(work(s, 'highlights')), hlT = T('project.highlights');
  const roleK = T('project.role_label'), yearK = T('project.year_label');
  const isFlag = p.tier === 'flagship' || p.tier === 'featured';
  const hasPortfolio = portfolioOf(p).length > 0;
  const front = !isFlag && p.cover ? `<figure class="frontispiece${p.cover.includes('/icons/') ? ' icon' : ''}"><div class="wrap">${img(p.cover, { root: '../', alt: (p.shotAlts || [])[0] || plain(work(s, 'title')), lazy: false, priority: true, sizesAttr: frontSizes(p.cover) })}</div></figure>` : '';
  const body = `${bar('../')}
${marginArt()}
<main id="main" data-room="${p.room || 'cabinet'}" data-beam="${p.beam}" style="${hue(p.beam)}">
  <div class="wrap p-head">
    <p class="crumbs"><a href="../index.html#work">${T('nav.work').h}</a> <span>/</span> <a href="../index.html#${p.beam}">${b.h}</a></p>
    ${p.appIcon ? appIcon(p, 'work-app-icon') : ''}<h1${title.a}>${title.h}</h1>
    <p class="sub"${sub.a}>${sub.h}</p>
    <div class="row"><span class="plaque status"${st.a}>${st.h}</span>${accessLinks(p, '../', true).replace(/class="link"/g, 'class="btn"')}</div>
  </div>
  ${hasPortfolio ? `<section class="project-portfolio" aria-label="${esc(T('gallery.title').p)}"><div class="wrap">${portfolioGallery(p, '../', true)}</div></section>` : isFlag ? signature(p) : front}
  ${projectStory(p)}
  <div class="wrap p-body">
    <div class="prose">
      <div class="summary${isTodo(p) ? ' todo' : ''}"${sum.a}>${sum.h.split(/\n\s*\n/).map((para) => `<p>${para}</p>`).join('')}</div>
      ${caseNotes(p)}
      ${hl.length ? `<h2${hlT.a}>${hlT.h}</h2><ul class="hl">${hl.map((h, n) => `<li${ed(`work.${s}.highlights.${n}`, h)}>${inline(h)}</li>`).join('')}</ul>` : ''}
    </div>
    <aside>
      ${factList(factRows(s, [
        { k: roleK, v: { a: ed(`work.${s}.role`, work(s, 'role')), h: inline(work(s, 'role')) } },
        { k: yearK, v: { a: ed(`work.${s}.year`, work(s, 'year')), h: inline(work(s, 'year')) } },
      ]))}
      <div class="stack" role="list" aria-label="Stack">${p.stack.map((x) => `<span role="listitem">${esc(x)}</span>`).join('')}</div>
      ${threads(p)}
    </aside>
  </div>
  ${hasPortfolio ? (isFlag ? signature(p) : '') : isFlag ? (p.rack || p.eras ? '' : plates(p)) : (p.gallery || []).length > 1 ? plates({ ...p, gallery: p.gallery.slice(1), shotAlts: (p.shotAlts || []).slice(1) }) : ''}
  <nav class="wrap next" aria-label="Register">
    <a href="${prev.slug}.html"><small>← ${T('project.previous').h}</small><strong>${inline(work(prev.slug, 'title'))}</strong></a>
    <a class="back" href="../index.html#work"${T('project.back').a}>${T('project.back').h}</a>
    <a href="${next.slug}.html" style="text-align:right"><small>${T('project.next').h} →</small><strong>${inline(work(next.slug, 'title'))}</strong></a>
  </nav>
</main>
${footer('../')}
${hasPortfolio ? imageViewer() : ''}
${scripts('../')}`;
  emit(`work/${s}.html`, `<!doctype html><html lang="en"><head>${head({ title: `${plain(work(s, 'title'))} · Prismet`, desc: plain(work(s, 'subtitle')), root: '../', url: `work/${s}.html`, project: p })}</head><body>${body}</body></html>`);
});

// Hidden records keep a one-line stub at their old URL, so links from elsewhere don't 404.
projects.filter((p) => !shown.includes(p)).forEach((p) => {
  const s = p.slug, w = (isTodo(p) || !p.cover) && !/decree|sidepanel/.test(s) ? T('project.drafting_stub') : T('project.withdrawn');
  const body = `${bar('../')}
${marginArt()}
<main id="main" class="withdrawn"><div class="wrap">
  <h1>${inline(work(s, 'title'))}</h1>
  <p${w.a}>${w.h}</p>
  <p><a class="btn" href="../index.html#work"${T('project.back').a}>${T('project.back').h}</a></p>
</div></main>
${footer('../')}`;
  emit(`work/${s}.html`, `<!doctype html><html lang="en"><head>${head({ title: `${plain(work(s, 'title'))} · Prismet`, desc: w.p, root: '../', noindex: true })}</head><body>${body}</body></html>`);
});

// ── pages from the section library ──────────────────────────────────────────────────────────
CUSTOM.forEach((pg) => {
  const list = (pg.sections || []).filter((s) => s && (ANNOTATE || !s.hidden));
  const body = `${bar()}
${marginArt()}
<main id="main" class="x-page">
${list.map((s, i) => renderSection(s, pg.slug, sectionCtx(i === 0))).join('\n')}
</main>
${footer()}
${scripts()}`;
  emit(`${pg.slug}.html`, `<!doctype html><html lang="en"><head>${head({ title: `${plain(pg.title || pg.slug)} · Prismet`, desc: plain(pg.description || pg.title || pg.slug), noindex: pg.status !== 'published', url: `${pg.slug}.html` })}</head><body>${body}</body></html>`);
});

// ── colophon ────────────────────────────────────────────────────────────────────────────────
{
  const t = T('colophon.title');
  const paras = Object.keys(S).filter((key) => /^colophon\.p\d+$/.test(key)).sort((a, b) => a.slice(10) - b.slice(10));
  const body = `${bar()}
${marginArt()}
<main id="main" class="colophon"><div class="wrap">
  <h1${t.a}>${t.h}</h1>
  <div class="prose">${paras.map((key) => `<p${k(key).a}>${k(key).h}</p>`).join('')}</div>
  <dl class="facts">
    <div><dt>Type</dt><dd>Marcellus · Martian Mono</dd></div>
    <div><dt>Licence</dt><dd>SIL Open Font License 1.1</dd></div>
    <div><dt>Requests to other sites</dt><dd>0</dd></div>
    <div><dt>Records</dt><dd>${shown.length}</dd></div>
  </dl>
  <p><a class="btn" href="index.html#work"${T('project.back').a}>${T('project.back').h}</a></p>
</div></main>
${footer()}`;
  emit('colophon.html', `<!doctype html><html lang="en"><head>${head({ title: `${t.p} · Prismet`, desc: plain(site('colophon.p1')), url: 'colophon.html' })}</head><body>${body}</body></html>`);
}

// ── artifact preview: the same page as a fragment (the artifact host supplies <head>/<body>) ─
if (PREVIEW) {
  emit('_preview.html', `<title>Prismet Workshop</title>
${GOOGLE_FONTS}<link rel="stylesheet" href="editor.css"><link rel="stylesheet" href="site.css">
<script src="site.js"></script>
${indexBody}`);
}
return { pages, missing, shown, projects, layoutState };
}
