# Arcade station

The player starts at the fixed overview. Street View is the other camera mode. The casino and scenic excursions use first-person seats. There is no free-flight control. On touch devices, the left stick moves and swiping looks around. Sprint toggles and Jump acts once. On keyboards use WASD, the mouse or arrow keys, Shift, Space and E. R resets the current walk.

## Destinations

The six district names and 11 side bays come from `scene/street-map.js` and `directory.js`. The latter maps the existing catalog IDs to 17 rooms. Game cards and 3D screens share the original SVGs. The web front door remains `/arcade`. Game links keep `/arcade/<id>`, with search, favorites, daily shortcuts, saved sessions and lenses at `/arcade/library.html`.

The native page passes only an allowed game ID or a supported navigation action to the host. WebKit accepts a string via the arcade message handler. The Android host checks same-origin messages and their frame. Mac uses the local Settler Scramble board adapter. Keep play chips, mix settings and match state separate from existing game and account data. The renderer contains no dashboard client or service integration.

## Building

Use Node 26 and run these commands from this directory.

```sh
npm install
node build.cjs
node ../../prismet-site/build.mjs
```

The first build bundles the local, network-independent native page in `PrismetStation.html`. It also updates the four web files beneath `prismet-site/pages`. The site ships those generated files, so a normal site build does not require the rendering toolchain. The web server keeps its existing external-script policy.

For the native candidates, copy the native HTML to the Apple shared NativeHome resource, import it with the Android station importer, then rebuild both. Do not copy development probes or use a hosted dashboard page. For changes to the browser Settler Scramble board, check both its renderer and its native fallback.

## Checking the result

Run the site server with its site folder pointing at the new dist build. Bind the test instance to 127.0.0.1 port 49714. Run `npm test` with a Playwright Chromium installation, or set CHROMIUM to a headless Chromium executable. To exercise the native page in addition to the room geometry, run `node walk.test.mjs --standalone`. Test captures are written under the ignored qa directory.

- `walk.test.mjs` checks entrances, cabinet clearances, return paths, lift movement and the casino in a headless browser.
- `launch.test.mjs web casino mac` checks the live local routes, return from a walk-up game, 22 tables, tours and the Mac fallback.
- `settlers.test.mjs` checks 18 seeded matches, save round trips, all 11 dice sums and 36 ordered pairs.

The tests do not certify a device build, platform content ratings, signing or a store release.
