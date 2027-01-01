// Verified public releases for records created before the December storefront update.
// Only links, platform labels and search tags belong in this list.
const editions = {
  'prismet-app': {
    tags: ["github"],
    links: [
      {"label": "App Store", "href": "https://apps.apple.com/us/app/prismet-arcade/id6785993194"},
      {"label": "Play in the browser", "href": "/arcade"},
      {"label": "App source on GitHub", "href": "https://github.com/sagedeutschle/kaleidoscope"},
      {"label": "Browser source on GitHub", "href": "https://github.com/sagedeutschle/Bayzyl/tree/main/showcase/prismet-site/pages/arcade", "detailOnly": true},
    ],
  },
  'savepoint': {
    tags: ["app store"],
  },
  'shorepact': {
    tags: ["app store", "itch.io"],
    links: [
      {"label": "App Store", "href": "https://apps.apple.com/us/app/settlers-creed/id6829396529"},
      {"label": "Play free on itch.io", "href": "https://gtrktscrb.itch.io/settlers-creed"},
      {"label": "Meet Settlers Creed", "href": "/shorepact"},
      {"label": "Invite-only browser playtest", "href": "/shorepact/play/", "detailOnly": true},
    ],
  },
  'bayzyl': {
    stack: ["Java 25", "Minecraft 26.3", "Gradle", "Paper", "Bukkit", "Fabric"],
    tags: ["github"],
    links: [
      {"label": "Downloads on GitHub", "href": "https://github.com/sagedeutschle/Bayzyl/releases/latest"},
      {"label": "Source on GitHub", "href": "https://github.com/sagedeutschle/Bayzyl"},
      {"label": "Build Big with Bayzyl", "href": "/bayzyl"},
    ],
  },
  'command-helm-remote': {
    tags: ["app store", "github"],
    links: [
      {"label": "App Store", "href": "https://apps.apple.com/us/app/command-helm/id6829226962"},
      {"label": "Bridge setup", "href": "https://github.com/sagedeutschle/command-helm-companion/blob/main/docs/backend-setup.md"},
      {"label": "Source on GitHub", "href": "https://github.com/sagedeutschle/command-helm-companion"},
      {"label": "Optional Mac preview", "href": "https://github.com/sagedeutschle/command-helm-desktop/releases", "detailOnly": true},
    ],
  },
  'third-shift-saints': {
    tags: ["itch.io"],
  },
  'virtual-desktop-for-mac': {
    tags: ["itch.io"],
  },
  'the-long-now': {
    links: [
      {"label": "Related game · Wizard King Simulator", "href": "/work/wizard-king-simulator.html"},
    ],
  },
  'littlebigville': {
    tags: ["app store", "itch.io"],
    links: [
      {"label": "App Store", "href": "https://apps.apple.com/us/app/littlebigville/id6840604060"},
      {"label": "Desktop ZIP on itch.io", "href": "https://gtrktscrb.itch.io/littlebigville"},
      {"label": "Support", "href": "/littlebigville/support.html", "detailOnly": true},
    ],
  },
  'livedesk': {
    links: [
      {"label": "All six scenes", "href": "/shop#wallpapers"},
      {"label": "Night City on itch.io", "href": "https://gtrktscrb.itch.io/livedesk-night-city", "detailOnly": true},
      {"label": "Bramblewick on itch.io", "href": "https://gtrktscrb.itch.io/livedesk-bramblewick", "detailOnly": true},
      {"label": "Asterport on itch.io", "href": "https://gtrktscrb.itch.io/livedesk-asterport", "detailOnly": true},
      {"label": "Canopy on itch.io", "href": "https://gtrktscrb.itch.io/livedesk-canopy", "detailOnly": true},
      {"label": "Pelagia on itch.io", "href": "https://gtrktscrb.itch.io/livedesk-pelagia", "detailOnly": true},
      {"label": "Signal Garden on itch.io", "href": "https://gtrktscrb.itch.io/livedesk-signal-garden", "detailOnly": true},
    ],
  },
  'steam-rewind': {
    tags: ["github"],
    links: [
      {"label": "Open Steam Rewind", "href": "/steam"},
      {"label": "Browser code on GitHub", "href": "https://github.com/sagedeutschle/Bayzyl/blob/main/showcase/server/public/steam.js"},
    ],
  },
  'debt-clock': {
    tags: ["github"],
    links: [
      {"label": "Open Accessible Debt Clock", "href": "/debt"},
      {"label": "Browser code on GitHub", "href": "https://github.com/sagedeutschle/Bayzyl/blob/main/showcase/server/public/debt.js"},
    ],
  },
  'uncle-scam': {
    tags: ["github"],
    links: [
      {"label": "Open the receipt", "href": "/scam"},
      {"label": "Browser code on GitHub", "href": "https://github.com/sagedeutschle/Bayzyl/blob/main/showcase/prismet-site/pages/scam.js"},
    ],
  },
  'team-awards': {
    tags: ["itch.io"],
  },
  'qr-tools': {
    tags: ["github"],
    links: [
      {"label": "Open browser tools", "href": "https://sagedeutschle.github.io/qr-scanner/"},
      {"label": "Source on GitHub", "href": "https://github.com/sagedeutschle/qr-scanner"},
    ],
  },
  'the-borrowed-sea': {
    tags: ["app store"],
    links: [
      {"label": "App Store", "href": "https://apps.apple.com/us/app/the-borrowed-sea/id6847126640"},
      {"label": "Support", "href": "/borrowed-sea/support.html", "detailOnly": true},
      {"label": "Privacy", "href": "/borrowed-sea/privacy.html", "detailOnly": true},
    ],
  },
  'artorias-godot-companion': {
    tags: ["itch.io"],
  },
  'civilian-traffic-sprites': {
    tags: ["itch.io"],
  },
  'settlers-creed-tabletop-audio': {
    tags: ["itch.io"],
  },
  'command-helm': {
    tags: ["github"],
    links: [
      {"label": "Mac preview on GitHub", "href": "https://github.com/sagedeutschle/command-helm-desktop/releases"},
      {"label": "Source on GitHub", "href": "https://github.com/sagedeutschle/command-helm-desktop"},
      {"label": "Companion on the App Store", "href": "https://apps.apple.com/us/app/command-helm/id6829226962", "detailOnly": true},
    ],
  },
  'yggdrasil': {
    links: [
      {"label": "Explore all 20 routes", "href": "/yggdrasil/routes.html"},
      {"label": "Offline route checker (ZIP)", "href": "/yggdrasil/route-check.zip"},
      {"label": "Route table (CSV)", "href": "/yggdrasil/routes.csv", "detailOnly": true},
      {"label": "Report source on GitHub", "href": "https://github.com/sagedeutschle/Bayzyl/tree/main/showcase/prismet-site/pages/yggdrasil", "detailOnly": true},
    ],
  },
  'wizard-king-simulator': {
    stack: ["Windows", "Linux", "macOS"],
    tags: ["itch.io"],
    links: [
      {"label": "Buy on itch.io", "href": "https://gtrktscrb.itch.io/wizard-king-simulator"},
      {"label": "Screenshots and details", "href": "/products/wizard-king-simulator"},
      {"label": "Support", "href": "/wizard-king-simulator/support.html", "detailOnly": true},
      {"label": "Privacy", "href": "/wizard-king-simulator/privacy.html", "detailOnly": true},
    ],
  },
};

// The editor and site build read the same values. Mark the catalog as updated
// when saved by the editor so subsequent changes (including removing a link)
// are respected. Never change the input catalog or unhide a record.
export function withPublicLinks(data) {
  if (data.publicLinksVersion >= 1) return data;
  const projects = data.projects.map(project => {
    const edition = editions[project.slug];
    if (!edition || project.hidden) return project;
    const entry = { ...project };
    if (edition.links) entry.links = edition.links.map(link => ({ ...link }));
    if (edition.stack) entry.stack = [...edition.stack];
    if (edition.tags) entry.aliases = [...new Set([...(entry.aliases || []), ...edition.tags])];
    return entry;
  });
  return { ...data, publicLinksVersion: 1, projects };
}
