# Arcade station

Drag or use the arrow keys to orbit and tilt. Scroll or pinch to zoom. The underside, lower deck, train, label toggle and reset controls work from the overview. Street View switches to first person. The casino and scenic excursions use first-person seats. There is no free-flight control. On touch devices, the left stick moves and swiping looks around. Sprint toggles and Jump acts once. On keyboards use WASD, the mouse or arrow keys, Shift, Space and E. R resets the current walk.

## Destinations

The six district names and 11 side bays come from `scene/street-map.js` and `directory.js`. The latter maps the existing catalog IDs to 17 rooms. Game cards and 3D screens share the original SVGs. The web front door remains `/arcade`. Game links keep `/arcade/<id>`, with search, favorites, daily shortcuts, saved sessions and lenses at `/arcade/library.html`.

The native page passes only an allowed game ID or a supported navigation action to the host. WebKit accepts a string via the arcade message handler. The Android host checks same-origin messages and their frame. All station seats including Settler Scramble stay in the local page. Library navigation still reaches the host. Keep play chips, mix settings and match state separate from existing game and account data. The renderer contains no dashboard client or service integration.

### Animal hosts

Reynard greets casino visitors. Mookie welcomes players on Arcade Row and accompanies the cabinet selector until play starts. Each of the 17 rooms, four lounge destinations and the skybridge has a separate host. The total is 24. The cast and placement rules live in `scene/hosts.js`. Add furniture and cabinets before choosing a host position. Keep the center aisle and lift landings clear.

`scene/host-kit.js` builds fur, feathers and scales in the local coordinate system of each body part. The surface detail moves with that part. The street creates nearby hosts as they enter view, then hides them outside viewing distance. Host animations use the same clock as the station and respect reduced motion.

## Playing in the station

On the web, Foundry offers Gravball, Archive offers Slipstream, and Reactor offers Prism Shift. Open the district or walk inside and choose a game. All three also have shortcuts on the casino rail and in Library search. The map and the physical cabinets share their artwork. Their pages run on the same origin and use local play. Two players need a shared keyboard. Native and embedded pages retain the original destinations.

The thumbnail and rooftop sign take you to a specific seat. The casino has an Arcade entrance. Move along the rail with its arrows or select a game directly. Escape goes back one step. Pending bot turns and timed moves stop while you confirm a new game. Progress is local to this player under `prismet.arcade.cabinet.v1.*`. The Library keeps its original routes, saves, daily modes and favorites. Nine-by-nine Go is exclusive to the station.

`salon.js` owns the lineup. `gallery.js` borrows the floor renderer and camera canvas until the player leaves. Keep direct ray picking in sync with the keyboard grid. The other surfaces use the projected corners of their table or screen to place the interactive board. `salon.cjs` bundles the shared controllers with the game engines. `move-sound.js` maps accepted moves to cues. The score and effects use the station mixer. Test with reduced motion, WebGL disabled and sound muted as well as the default settings.

## Building

Use Node 26 and run these commands from this directory.

```sh
npm install
node build.cjs
node ../gravball/build.cjs
node ../prism-shift/build.cjs
node walk.test.mjs --web
node ../../prismet-site/build.mjs
```

The first build bundles the local, network-independent native page in `PrismetStation.html`. It also updates the four web files beneath `prismet-site/pages`. The site ships those generated files, so a normal site build does not require the rendering toolchain. The web server keeps its existing external-script policy.

For a private dashboard candidate, run `node salon.cjs /absolute/path/to/company-site/network` here and rebuild its `network/scene/build.sh` with the same Three.js and esbuild versions. The generated module is local to the dashboard. It makes no network requests.

For the native candidates, copy the native HTML to the Apple shared NativeHome resource, import it with the Android station importer, then rebuild both. Do not copy development probes or use a hosted dashboard page. For changes to the browser Settler Scramble board, check both its renderer and its native fallback.

## Checking the result

Run the site server with its site folder pointing at the new dist build. Use an available loopback port and set ARC_BASE to the complete local /arcade URL. The default is http://127.0.0.1:49714/arcade. Run `npm test` with a Playwright Chromium installation, or set CHROMIUM to a headless Chromium executable. To exercise the native page in addition to the room geometry, run `node walk.test.mjs --standalone`. Test captures are written under the ignored qa directory.

- `node hosts.test.mjs` checks the cast, finite geometry, idle animation, collisions, proximity labels and distance culling.
- `walk.test.mjs` checks entrances, cabinet clearances, return paths, lift movement and the casino in a headless browser.
- `launch.test.mjs web casino mac` checks the 21 in-world games, web Library routes, 22 tables, tours and the Mac Library handoff.
- `node orbit.test.mjs` checks the packaged camera and touch controls.
- `node --test go.test.mjs sound.test.mjs` checks Go rules, bots and cues across 21 games.
- `settlers.test.mjs` checks 18 seeded matches, save round trips, all 11 dice sums and 36 ordered pairs.

For the embedded Library navigation check, point ARC_BASE at the local wrapper fixture. The site server rejects all framing. Keep that protection enabled.

The tests do not certify a device build, platform content ratings, signing or a store release.
