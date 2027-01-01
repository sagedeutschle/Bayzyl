// Standalone support and marketing pages predate the project renderer. Add
// their edition links from the same public records used in the shop. No client JS.
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

export function addEditionLinks(dist, published) {
  function destination(slug, pattern) {
    const href = published.get(slug)?.links.find(link => pattern.test(link.href))?.href;
    if (!href) throw Error('No published ' + pattern + ' destination for ' + slug);
    return href;
  }
  const apple = slug => destination(slug, /^https:\/\/apps\.apple\.com\/us\/app\/[\w-]+\/id\d+$/);
  const itch = slug => destination(slug, /^https:\/\/gtrktscrb\.itch\.io\/[\w-]+$/);
  const arcade = apple('prismet-app');
  const bayzyl = destination('bayzyl', /^https:\/\/github\.com\/sagedeutschle\/Bayzyl\/releases\/latest$/);

  // Fail a build if a template stops accepting the expected link, instead
  // of quietly shipping a support page with no way to get the app.
  function annotate(path, edits) {
    const file = join(dist, path);
    let html = readFileSync(file, 'utf8');
    for (const [slot, value] of edits) {
      const next = html.replace(slot, value);
      if (next === html) throw Error('Missing edition link placement in ' + path + ': ' + slot);
      html = next;
    }
    writeFileSync(file, html);
  }

  const support = {
    bonfire: [[apple('savepoint'), 'Get Bonfire on the App Store']],
    'borrowed-sea': [[apple('the-borrowed-sea'), 'Get The Borrowed Sea on the App Store']],
    littlebigville: [[apple('littlebigville'), 'App Store'], [itch('littlebigville'), 'Desktop download on itch.io']],
    shorepact: [[apple('shorepact'), 'App Store'], [itch('shorepact'), 'Play solo on itch.io']],
    'wizard-king-simulator': [[itch('wizard-king-simulator'), 'Desktop edition on itch.io']],
  };
  for (const [folder, editions] of Object.entries(support)) {
    const links = editions.map(([href, label]) => `<a href="${href}">${label} ↗</a>`).join(' &nbsp;·&nbsp; ');
    annotate(folder + '/support.html', [['</h1>', `</h1>\n    <p>${links}</p>`]]);
  }

  annotate('bayzyl.html', [
    [/bayzyl\.css\?v=\w+/, 'bayzyl.css?v=20261230'],
    [/(<span class="eyebrow">Minecraft: Java Edition · )[^<]*/, '$1Paper, Bukkit &amp; Fabric'],
    [/<a class="hero-link" href="#gallery">.*?<\/a>/,
      `<div class="build-links"><a class="hero-link" href="${bayzyl}">Download on GitHub <span aria-hidden="true">↗</span></a>$&</div>`],
    ['Bayzyl on GitHub (source, releases, docs)</a>',
      `Source and documentation on GitHub</a>\n        <a href="${bayzyl}">Download Bayzyl for Paper, Bukkit or Fabric</a>`],
    ['Prismet Arcade, live on the App Store', `<a href="${arcade}">Prismet Arcade on the App Store</a>`],
  ]);
  annotate('shorepact.html', [
    [/<a class="button" href="https:\/\/gtrktscrb\.itch\.io\/settlers-creed">/,
      `<a class="button" href="${apple('shorepact')}">Get on the App Store</a><a class="text-link" href="${itch('shorepact')}">`],
    [/The native 1\.1 candidate contains all four games\.[^<]+/,
      'The App Store edition includes all four games. The gallery shows the earlier 1.1 preview. The browser playtest is invitation-only.'],
    [/Native iPhone, iPad and Mac candidates[^<]+/,
      'App Store collection · Free solo play on itch.io · Invitation-only online playtest'],
    ['<a class="text-link" href="/arcade">', `<a class="text-link" href="${arcade}">App Store</a>$&`],
  ]);
}
