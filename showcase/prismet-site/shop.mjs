const escape = (text) => String(text).replaceAll('&', '&amp;').replaceAll('"', '&quot;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
const media = (file) => '/shop/media/' + file;

function card(product, featured = false) {
  const { id, title, price, platform, description, frames } = product;
  const first = frames[0];
  const print = product.section === 'prints';
  const isFree = price === 'Free';
  const freeAction = product.downloadOnly ? 'Download' : 'Play';
  const store = id === 'bonfire' ? 'the App Store' : 'itch.io';
  const apple = product.appleURL ? `<a class="sample" href="${escape(product.appleURL)}" aria-label="Get ${escape(title)} on the App Store">App Store <span aria-hidden="true">↗</span></a>` : '';
  const sample = product.sample ? `<a class="sample" href="${escape(product.url)}#demo">${escape(product.sample)}</a>`
    : id === 'virtual-desktop-for-mac' ? '<a class="sample" href="/virtual-desktop/index.html">Watch the Mac demo</a>' : '';
  return `<article class="product${featured ? ' feature' : ''}" id="${id}" aria-labelledby="${id}-title">
    <a class="art" href="${media(first.image)}" data-preview aria-label="Preview ${escape(title)} ${print ? 'artwork' : 'screenshots'}">
      <img src="${media(product.thumbnail)}" width="${first.width}" height="${first.height}" alt="${escape(first.caption)}" ${featured ? 'fetchpriority="high"' : 'loading="lazy"'} decoding="async">
      <span class="view-label" aria-hidden="true">${print ? '' : 'View images '}<b>↗</b></span>
    </a>
    <div class="product-copy">
      <p class="format">${escape(platform)}</p>
      <div class="name-price"><h3 id="${id}-title"><a href="/products/${id}">${escape(title)}</a></h3><span>${price}</span></div>
      <p class="description">${escape(description)}</p>
      <div class="actions"><a class="shop-action" href="${escape(product.url)}" aria-label="${escape(isFree ? freeAction+' '+title+' free on '+store : 'View '+title+' on '+store)}">${isFree ? freeAction+' on '+store : 'View on '+store} <span aria-hidden="true">↗</span></a>${apple}${sample}</div>
    </div>
    <template class="product-images">${frames.map(f => `<a href="${media(f.image)}">${escape(f.caption)}</a>`).join('')}</template>
  </article>`;
}

const groups = [
  ['games', 'Games', ''],
  ['assets', 'Game assets', ''],
  ['apps', 'Apps', ''],
  ['tools', 'Tools & utilities', ''],
  ['wallpapers', 'LiveDesk wallpapers', 'Animated desktops for KDE Plasma 6 on Linux. Each includes a free visual preview.'],
  ['prints', 'Printable art', ''],
];

// Direct choices for desktop releases and mobile apps. Keep browser games,
// paid assets and the six LiveDesk listings in their illustrated departments.
function downloads(published) {
  const entries = [
    ['prismet-app', 'Prismet Arcade', 'iPhone, iPad & Mac'],
    ['shorepact', 'Settlers Creed', 'Four tabletop games · Solo browser edition'],
    ['littlebigville', 'Littlebigville', 'Apple devices · Offline desktop ZIP'],
    ['the-borrowed-sea', 'The Borrowed Sea', 'iPhone, iPad & Mac'],
    ['savepoint', 'Bonfire', 'Creative studio for Apple devices'],
    ['command-helm-remote', 'Command Helm', 'iPhone & iPad · Requires a host bridge'],
    ['command-helm', 'Command Helm Desktop', 'Apple silicon preview · Not notarized'],
    ['bayzyl', 'Bayzyl', 'Minecraft Java · Paper, Bukkit & Fabric'],
    ['qr-tools', 'QR Scanner & pocket tools', 'Browser tools'],
  ];
  const rows = entries.map(([slug, title, note]) => {
    const project = published.get(slug);
    if (!project) return '';
    const actions = project.links.filter(l => !l.detailOnly && (l.href.startsWith('https://') || l.href === '/arcade'));
    const links = actions.map(({label, href}) =>
      `<a href="${escape(href)}" aria-label="${escape(title)} — ${escape(label)}">${escape(label)} <span aria-hidden="true">${href.startsWith('/') ? '→' : '↗'}</span></a>`
    ).join('');
    return `<li><div><a href="/work/${slug}.html">${escape(title)}</a><small>${escape(note)}</small></div><div class="actions">${links}</div></li>`;
  });
  return `<section class="department shell" id="downloads" aria-labelledby="downloads-heading">
    <div class="section-header"><h2 id="downloads-heading">App Store &amp; GitHub</h2></div>
    <ul class="download-list">${rows.join('\n')}</ul>
  </section>`;
}

export function renderShop(products, published) {
  return `<!doctype html>
<html lang="en"><head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="theme-color" content="#19191C"><meta name="description" content="Get Prismet games, tools and apps from the App Store, GitHub and itch.io. Browse assets, prints and animated KDE wallpapers.">
<title>Games, apps, tools, prints &amp; wallpapers · Prismet Shop</title>
<link rel="canonical" href="https://prismet.xyz/shop"><meta property="og:title" content="Prismet Shop · Games, apps, tools, prints &amp; wallpapers">
<meta property="og:description" content="Browse Prismet’s games, apps, asset packs, tools, printable art and animated KDE wallpapers.">
<meta property="og:image" content="https://prismet.xyz/shop/media/littlebigville-1.webp">
<link rel="icon" href="/prismet-mark.svg" type="image/svg+xml"><link rel="stylesheet" href="/shop/catalog.css"><script src="/site.js"></script><script defer src="/shop/gallery.js"></script>
<link rel="stylesheet" href="/art/castle-landing.css"></head><body class="castle-landing">
<a class="skip" href="#main">Skip to products</a>
<header class="site-bar"><div class="shell bar-inner">
  <a class="brand" href="/"><img width="36" height="36" src="/prismet-mark.svg" alt="">Prismet</a>
  <nav aria-label="Prismet"><a href="/">Portfolio</a><a href="/shop" aria-current="page">Shop</a><a href="https://gtrktscrb.itch.io">itch.io <span aria-hidden="true">↗</span></a></nav>
</div></header>
<main id="main">
<div class="intro"><div class="shell">
  <h1>Games, apps, tools, prints <i>&amp;</i> wallpapers.</h1>
  <nav class="departments" aria-label="Browse products"><a href="#downloads">App Store &amp; GitHub</a>${groups.map(([id,name])=>`<a href="#${id}">${name}</a>`).join('')}</nav>
</div></div>
${groups.map(([id,name,description])=>{
  const entries=products.filter(p=>p.section===id);
  return `<section class="department shell" id="${id}" aria-labelledby="${id}-heading">
    <div class="section-header"><h2 id="${id}-heading">${name}</h2>${description?`<p>${description}</p>`:''}</div>
    <div class="products ${id}">${entries.map(p=>card(p, id==='games' && p.id==='littlebigville')).join('\n')}</div>
  </section>${id === 'games' ? downloads(published) : ''}`;
}).join('\n')}
</main>
<footer class="site-footer"><div class="shell"><a class="brand" href="/">Prismet</a><a href="#main">Back to top ↑</a></div></footer>
<dialog id="preview" aria-labelledby="preview-title"><div class="dialog-head"><h2 id="preview-title"></h2><button type="button" data-close>Close</button></div>
<figure><img id="preview-image" width="1280" height="800" alt=""><figcaption aria-live="polite"></figcaption></figure>
<div class="dialog-controls"><button type="button" data-step="-1">← Previous</button><p id="frame-number"></p><button type="button" data-step="1">Next →</button></div></dialog>
</body></html>`;
}
