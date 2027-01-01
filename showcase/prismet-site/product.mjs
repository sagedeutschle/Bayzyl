// Only shop data and reviewed buyer notes belong on these public pages.
const escape = value => String(value).replaceAll('&', '&amp;').replaceAll('"', '&quot;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
const media = file => '/shop/media/' + encodeURIComponent(file);
const categories = { games: 'Games', assets: 'Game assets', apps: 'Apps', tools: 'Tools & utilities', wallpapers: 'LiveDesk wallpapers', prints: 'Printable art' };

function gallery({frames, title}) {
  const first = frames[0];
  const size = first.width / first.height;
  // Keep a stable stage as the customer moves between portrait and landscape shots.
  const shape = size < 1.4 ? 'tall' : size < 1.7 ? 'standard' : 'wide';
  return `<figure class="showcase" aria-label="${escape(title)} images">
    <a class="full-image ${shape}" href="${media(first.image)}" aria-label="Open full-size image">
      <img src="${media(first.image)}" width="${first.width}" height="${first.height}" alt="${escape(first.caption)}" fetchpriority="high">
    </a>
    <figcaption>
      <span class="caption" aria-live="polite">${escape(first.caption)}</span>
      <a class="enlarge" href="${media(first.image)}">Full size <span aria-hidden="true">↗</span></a>
    </figcaption>
    <div class="filmstrip">${frames.map((frame, i) => `
      <a href="${media(frame.image)}" aria-label="Image ${i + 1} of ${frames.length} — ${escape(frame.caption)}"${i === 0 ? ' aria-current="true"' : ''}>
        <img src="${media(frame.image)}" width="${frame.width}" height="${frame.height}" alt="${escape(frame.caption)}">
      </a>`).join('')}
    </div>
  </figure>`;
}

export function renderProduct(product, details) {
  const {id, price, platform, frames, section} = product;
  const title = escape(product.title);
  const description = escape(product.description);
  const url = escape(product.url);
  const first = frames[0];
  const canonical = 'https://prismet.xyz/products/' + encodeURIComponent(id);
  const action = price === 'Free' ? (product.downloadOnly ? 'Download' : 'Play') : 'Buy';
  const store = id === 'bonfire' ? 'the App Store' : 'itch.io';
  const apple = product.appleURL ? `<a class="shop-action" href="${escape(product.appleURL)}"><span>Get on the App Store <span aria-hidden="true">↗</span></span><strong>Free</strong></a>` : '';
  const help = id === 'bonfire' ? `<nav class="actions" aria-label="Bonfire">
          <a class="sample" href="/bonfire/support">Support</a>
          <a class="sample" href="/bonfire/privacy">Privacy policy</a>
        </nav>` : '';
  const sample = product.sample ? `<a class="sample" href="${url}#demo">${escape(product.sample)}</a>`
    : id === 'virtual-desktop-for-mac' ? '<a class="sample" href="/virtual-desktop/index.html">Watch the Mac demo</a>' : '';
  return `<!doctype html>
<html lang="en"><head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${title} · Prismet Shop</title>
<meta name="theme-color" content="#19191C"><meta name="description" content="${description}">
<link rel="canonical" href="${canonical}">
<meta property="og:url" content="${canonical}"><meta property="og:type" content="website">
<meta property="og:title" content="${title} · Prismet Shop"><meta property="og:description" content="${description}">
<meta property="og:image" content="https://prismet.xyz${media(first.image)}">
<meta property="og:image:alt" content="${escape(first.caption)}"><meta name="twitter:card" content="summary_large_image">
<link rel="icon" href="/prismet-mark.svg" type="image/svg+xml">
<link rel="stylesheet" href="/shop/catalog.css"><link rel="stylesheet" href="/shop/product.css">
<script src="/site.js"></script><script defer src="/shop/product.js"></script>
<link rel="stylesheet" href="/art/public-pages.css"></head><body>
<a class="skip" href="#main">Skip to product</a>
<header class="site-bar"><div class="shell bar-inner">
  <a class="brand" href="/"><img width="36" height="36" src="/prismet-mark.svg" alt="">Prismet</a>
  <nav aria-label="Prismet"><a href="/">Portfolio</a><a href="/shop" aria-current="true">Shop</a></nav>
</div></header>
<div class="prism-band"><div class="shell">
  <a class="collection" href="/shop#${escape(id)}"><span aria-hidden="true">←</span> ${escape(categories[section] || 'Shop')}</a>
</div></div>
<main id="main" class="shell">
  <article class="listing">
    <header class="identity">
      <p>${escape(platform)}</p>
      <h1>${title}</h1>
    </header>
    ${gallery(product)}
    <div class="order">
      <p>${description}</p>
      <div class="purchase">
        <a class="shop-action" href="${url}"><span>${action} on ${store} <span aria-hidden="true">↗</span></span><strong>${escape(price)}</strong></a>
        ${apple}${sample}${help}
      </div>
      <ul aria-label="Product details">${details.map(line => `<li>${escape(line)}</li>`).join('')}</ul>
    </div>
  </article>
</main>
</body></html>`;
}
