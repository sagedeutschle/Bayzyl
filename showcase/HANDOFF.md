# prismet.xyz — handoff (2026-10-03)

## A page for recruiters — 2027-01-01 (local branch, not pushed)

`recruiters.html` is the short page for someone hiring: who Sage is (Computer Science and Engineering at The Ohio
State University, graduating in 2029, looking for a software engineering internship or co-op), four projects with
their case studies and public links, skills, how he works, and the LinkedIn and GitHub profiles. Sage asked for no
GPA and no course list; the page also carries no email address and no resume link, because neither exists to publish.

How it is made: a library page in `data/pages.json` (slug `recruiters`, published, not in the navigation), so every
word, the order of its sections and the records it shows are edited at `/edit` like any other page. The four doors
come from the `records` section, so their store and source links are the register's. The profile list is a new
library section, `links` (`pages/lib/sections.js`): `- Label: address` lines drawn as the home page's `.doors-list`,
with the same address rule as a button (https or a path in the site). `site.css` gained two rules for library
sections: `**bold**` takes the primary ink, as in About, and the links list keeps the reading width.

What follows the page (`pages/lib/render.js`, `ROLE_PAGE`): while it is published, the hero's "Discuss a role" opens
it and the footer of every rendered page names it by its title; as a draft or hidden page, or without one, the
button goes to LinkedIn as before, so unpublishing it at `/edit` cannot leave a dead link. The home page's About has
one new paragraph, `about.p0` in `content/site.md`, flagged there as proposed; Sage's paragraphs are unchanged.

Facts behind the page's claims, checked on 2027-01-01: 463 annotated test methods under `src/test` (the page says
"more than 400"); `.github/workflows/plugin.yml` builds, tests and packages the install files; the browser edition of
Settlers Creed ships the compiled rules as WebAssembly (`tools/deploy/pack-shorepact.mjs`); Command Helm's durable
queue and persistent terminal sessions, and Prismet Arcade's shared Swift package, are described in their public
repositories.

Evidence (branch `site/recruiter-page`, based on main `d6fffa3`): the build and `verify.mjs`; `edit-check.mjs` with
new checks for the `links` section and for the employer link in each page status, three of them after a red run;
`portfolio-check.mjs` with contracts that hold whatever the words say (the page is published and indexable, each
record it names is shown with its case study and the register's public links, both profiles are the owner's); the
other rule checks of the build job; and `gate.sh` against a local server, which now asks for `/recruiters.html`.
`site-check.mjs` lists the page and `edit-smoke.mjs` now finds the page it makes by title, since the site has a
page of its own; neither was run, because Playwright is not installed on the Mac the change was made on. In their
place, headless Chrome loaded the page, the home page, a record and the colophon at 1440 and 390 wide, and the page
again in the light theme: no console or network errors, no horizontal overflow, no broken image. Not covered: the
browser job itself, a real phone, and the private word list (no list on that Mac; the Action has it). Nothing was
pushed or deployed.

## Wordgame daily board on the web — 2026-12-09

`/arcade/wordle?mode=daily` took its word from the built-in list by date seed, so the web
board never matched the apps' daily word. It now plays the word from this site's own feed:
`pages/arcade/daily-word.js` asks `GET /api/wordle?date=<the player's local date>` once and
`pages/arcade/extended.js` builds the board from the answer.

Rules: the date, save slot and streak of this one board use the player's local calendar day
(every other daily board stays on UTC). The engine state carries `daily: true` only for a
word that came from the feed; a stored daily board without that mark is discarded, so a
board saved by the earlier version is never shown as the day's word. The board is stored as
soon as it opens, so a reload does not ask the feed again; a restart keeps the same word.
When the feed fails there is no board: the page shows a Retry control, or, for a day the
feed no longer serves (400), a pointer to today's board. Free play and shared seeds still
use the built-in list. Guesses are still limited to the native collection of 475 words plus
the day's word, as in the apps.

Evidence before release (branch `claude/web-wordgame-daily-feed`, based on main `b6ba932`):
`puzzle-games-check.mjs` covers the feed reader (date match, five letters, 400, 502, 429,
no connection, bad JSON, time limit, release of an unread reply) and the daily mark, each
after a red run. `site-check.mjs` has 24 new browser checks at 1440 and 390 with the feed
stubbed by a test word that the built-in lists lack; 12 failed before the change, 6 failed
again with single behaviours removed, and all 219 checks pass after it. The rule checks of
the build job that cover the Arcade, the 29 server tests
and `gate.sh` against a local server passed. A headless run against a local server with the
real feed stored a board whose word has the same fingerprint as the live feed, with one
feed request and no console error; no answer was printed. Not covered: a real phone or
tablet, and browsers other than Chromium. Sage authorized the release on 2026-12-09. A
normal revert restores the built-in daily word.

## Daily puzzle second source — 2026-12-09

`/api/wordle` had one source. If the date-addressed fetch failed (blocked address, outage,
changed format), every app got 502 and the daily broker's published copy went unused. The
service now reads that copy as a second source when the first fetch fails: a public storage
object (`DAILY_WORD_FALLBACK_URL` in `server/wordle-daily.js`) that the daily broker fills
each night from at least two independent publishers.

Rules: the copy is used only when it holds a five-letter answer for exactly the requested
date (it holds the New York date only, so other active dates still return 502 during an
outage); the JSON body stays `{answer,date,sourceName:"Daily"}`; a second-source reply adds
the header `x-daily-origin: fallback` and one server log line; that answer is cached for at
most one minute so the first source is retried; both fetches share the one request deadline
(3.6 s and 2.4 s by default). `WORDLE_FALLBACK_URL=off` disables it. No secret, dependency
or migration is involved.

Evidence before release (branch `claude/wordle-feed-fallback-20261209`, based on main
`25dab4c`): the 17 existing server tests passed unchanged and 12 new tests passed after a
red run (10 failed on the missing feature); the product-route check passed; `gate.sh` passed
against a local server with `GATE_WORDLE=require`. A live run with the first source stubbed
to fail served the New York date from the real published copy in under one second, with the
same fingerprint as the live feed, and refused a date the copy does not hold; no answer was
printed. The checks do not establish how the deployed server behaves when the first source
really fails: watch for the `x-daily-origin: fallback` header and the server log line.
Sage authorized the release on 2026-12-09. A normal revert restores the single source.
Released as main `b6ba932` (#33); the deploy run's live gate passed on 2026-12-09.

## Exact daily puzzle — 2026-11-02 local candidate

The daily endpoint candidate reads the public date-addressed Wordle JSON response
directly instead of waiting for the Supabase news-consensus broker. It validates
the exact requested `print_date` and five ASCII letters, then preserves the
shipping `{answer,date,sourceName:"Daily"}` JSON shape. No credentials, account,
paywall access or archive are involved. The existing broker service is unchanged.

Existing `/api/wordle` clients keep the New York date. New clients should request
`/api/wordle?date=YYYY-MM-DD` with the player's current local date; only dates
currently active somewhere from UTC-12 through UTC+14 are accepted. Each date has
an independent positive cache entry, so local midnight cannot return yesterday's
cached word. Upstream errors and date mismatches return an unavailable response;
no unrelated puzzle is substituted. The client must also validate the response
date and distinguish unavailable Daily from local/practice play.

This is a local candidate based on main `553c879`, not a production deployment.
Local evidence: 13 new service/HTTP tests passed after red-green reproduction;
the site build/verification, all 25 existing workflow regression scripts and the
594-check editor contract passed. A real local HTTP request for the already-active
next calendar date returned the matching released answer in a combined 631 ms
including an independent upstream comparison; the answer was not printed.
The checks do not establish Fly-to-upstream availability or reliability at midnight.

Release through the existing approved main-branch workflow only after owner
authorization; its existing product-route check now runs the daily tests. No dependency,
secret, migration or service retirement is required. `WORDLE_TIMEOUT_MS` and
`WORDLE_CACHE_MS` remain bounded tuning options; `WORDLE_DAILY_URL` is no longer
used. Confirm both the default date and an active explicit date against the
upstream after deployment, then verify foreground/midnight behavior in the native
next-release client. A normal revert restores the previous endpoint behavior.

## WebSocket Origin validation — 2026-10-31 candidate

`signaling.js` now rejects browser upgrade requests unless Origin is exactly
`https://prismet.xyz` or `https://www.prismet.xyz`. Native clients that omit Origin
keep working. Explicit empty/null values, duplicate headers, alternate ports,
insecure origins and hostname/path spoofs are rejected with HTTP 403 before upgrade.
Rejected sockets are destroyed after the response finishes, including peers that
retain a writable TCP half. This is browser-origin validation, not client authentication.

`signaling-origin-check.mjs` exercises real local WebSocket connections and a raw
half-open client. Its 12 cases and the existing signaling checks pass; the check is
wired into the site workflow. The site build and 25 check scripts pass, as do the
138 headless page checks and the editor browser smoke test. The three route checks
require the same built-site copy under `server/site` that CI creates.

This entry describes a review-branch candidate, not a production deployment.
No public products or data were removed. Deploy through the existing workflow only;
rollback is a normal revert of this change, with no source-history rewrite.

The first branch CI run passed build/gates but could not install its pinned
Playwright on the new ubuntu-latest (26.04). The browser job now uses the compatible
ubuntu-24.04 image; this does not change the production application or browser version.

## Project inventory refresh — 2026-10-31

The portfolio now has 60 project records (58 visible, two hidden) under the same six category IDs. All 18 previous records were reviewed; 42 records were added from source evidence, with worktrees/mirrors/supporting components consolidated. Westeros and Helix Research Desk are visible development records with editor/nonclinical research limits; Decree and WoW remain hidden archives. Command Helm editor, current phone companion, historical Helm remote and KDE desktop are separate records. Current Prismet Arcade 1.3 App Store and Bayzyl alpha.2 prerelease facts were independently checked against the official store/release endpoints.

All original 40 curated views remain. Four reviewed images add an installed iPhone Prismet home, installed Music Helm standby, cropped historical Castra interface and Labienus preparation monitor. The Castra crop omits machine/session details. Physical-device, historical and preflight labels travel with the images. Other new records can remain text-only; no synthetic interface screenshots were invented.

The legacy `/api/projects` catalog is refreshed to 60 entries while retaining schemaVersion 1, existing IDs and its older category enum. The image overlay now explicitly packages only `app/data/projects.json`; `deploy-catalog-check.py` verifies its exact bytes and excludes sibling state. The blocking build job runs this regression test.

The larger catalog exposed a real editor reload limit: loading each content file independently exceeded the unchanged 120-request budget. The editor now uses an authenticated, server-selected bounded bundle for load/history/reload. PIN and session protections and the original per-file APIs remain. Browser smoke verifies two loads use two bundle requests and preserve the full edit, reload, publish and history workflow.

Bayzyl Next-step navigation and roadmap use separate wording keys (`bench.next_step` and `bench.next`). The previous duplicated key silently substituted roadmap prose for the button label. Gallery contracts now cover 44 views/11 curated portfolios; browser page checks include eight new representative project pages.

## Arcade overhaul: motion for every game, a 3D Rubik's Cube, the library in the app's voice — 2026-10-24

Sage asked for an update to the Arcade: every game overhauled with animations, a 3D version of the Rubik's Cube,
"as pretty as the app version of Prismet Arcade", and pushed live when done. Everything stays inside
`pages/arcade.html`, `pages/arcade/` and the checks; no engine rule, save format, route, API, editor or `site.css`
change. Spec: `~/Desktop/GtrktscrB/docs/superpowers/specs/2026-10-24-prismet-arcade-overhaul-design.md` (Sage's Mac).

**Library (`/arcade`).** The iOS Home's structure with the site's tokens: the lens iris (the app's six-hue wheel,
`.iris`, turning once a minute) beside "Prismet · turn the lens."; the search field with a Clear button; an
"On the cabinet" strip (`#cabinet`) that offers the three most recent local saves with moves to resume (portable
saves only while still in play, `resumeItems` in `app-shell.js`); favorites with a star on every card, kept in
`localStorage` under `prismet.arcade.favorites.v1` and shown under "Your favorites"; categories as the app names
them. Cards are shaped like the app's tiles: the art on top, title, one-line subtitle, 18px corners, a keyline in the
game's accent, no drop shadows; they rise in once, staggered. Wording is unchanged.

**Tile art.** The app's own SVG tiles (`ios/IconSources/game-tiles` in the app repo) replace the 128px WebPs under
`pages/arcade/art/*.svg`; two new tiles in the same isometric voice for Settler Scramble (`catan.svg`) and Uncle
Scam (`unclescam.svg`), which had none. `catalog.js` also carries each game's accent (`GameCard.accent` in the app).

**Game shell.** `showGameArt` (app-shell.js) puts the tile beside the title and sets `--accent` on the page: the play
panel's glow, selected cells, focus rings and the outcome line follow it. Mode links read as one segmented control.
The score pops when it changes. A win adds `.celebrate` to the board for 1.7 s: one sheen sweeps across and the
accent glows once.

**Motion (`motion.js`, used by `arcade.js` and `extended.js`), always answering the move just made:** 2048 tiles
slide their real paths (`slides2048` reproduces the engine's merge order), then merges and the spawned tile pop;
Minesweeper reveals cascade outward from the pressed square (`cascadeDelays`), a struck mine shakes the field and the
mines appear in turn; Lights Out flips the five lights; chess, checkers and Sliding‑15 pieces travel from their old
square (keyed FLIP: `data-key` per piece, `matchMoved` pairs pieces that stayed put first, then the nearest
leftover); Connect Four discs drop down their column; Reversi discs flip over (the colour blends through the turn)
and new discs settle; Sea Battle hits burst and misses ripple; Snake's head glows and the apple pulses; Wordgame rows
flip letter by letter; Sudoku, Nonogram, Gomoku and Brick Bench entries settle; Solitaire, Spider and Crazy 8 cards fly
between piles (keyed by rank and suit); Settler Scramble buildings settle in and roads draw. Every effect is off under
`prefers-reduced-motion` (the last block of `arcade.css`).

**The 3D cube (`cube3d.js`, geometry in `cube-math.js`).** CSS 3D, no dependency (the CSP allows no CDN): 26 cubies
of six faces each, stickers coloured by the engine's colour order with a plastic chamfer and a gloss, shaded by how
each face meets the light under the current orbit (`--dim`). The engine's state drives the scene the way the app's
SceneKit view does: `movesBetween` diffs the move history, one appended move or one undo plays as a sequential layer
turn on a pivot (160 ms, 256 ms for a half turn; at most six queued), the affected cubies snap onto the exact model
matrices when the turn ends, and anything else (scramble, restart, import) snaps. Interaction as in the app: drag a
sticker to turn its layer (`resolveDrag` picks the face turn whose on-screen motion best matches the drag, through the
orbit), drag beside the cube to orbit, arrow keys orbit, Home resets the view, letter keys turn (`keymap` in
`games/rubiks-cube.js`: lowercase as the engine defines the move, Shift for the prime), and the 18 move buttons stay as
a keypad laid out by face (`.engine-controls.kind-cube`) with Undo turn under them. The flat six-face net remains under
the cube as "Flat view" (`.cube-net`) and carries the accessible state; the scene is `aria-hidden`. Model space is
y‑up, z toward the viewer; CSS flips y, so model rotations about x and z play with the opposite sign and rotations
about y keep theirs (`cssMatrix`, `turnAngle`). The engine and its native-parity fixtures are unchanged.

**Checks.** New `tools/tests/arcade-motion-check.mjs` (in `site.yml`): 51 assertions over the pure helpers (slide
maps, spawn, cell diffs, cascades, FLIP pairing, cube matrices, turn angles, orbit projection, drag resolution,
history diffs, shading, resume items, relative times). `site-check.mjs` now also opens `/arcade`,
`/arcade/rubiks-cube`, `/arcade/2048`, `/arcade/chess` and `/arcade/solitaire` at 1440, 390 and 375 (its static
server maps the Arcade routes and answers `/api/arcade/config` with sync off), and checks the library's 23 cards and
tiles, a star under Your favorites and back, search and Clear, the cube's 26 cubies, 54 stickers, flat view, a key
turn and Undo settling the pivot, the 19-button keypad, 2048 arrow keys and spawns, and chess's 64 squares and 32 keyed
pieces. `gate.sh` checks the three new modules and five SVG tiles. `arcade-shell-check` still finds its three CSS
strings.

**Evidence before the push (Sage's Mac, 2026-10-24 evening):** build/verify clean; all 24 node check scripts pass;
the local gate passes; `site-check` 138 of 138 in Chromium 1194 at 1440, 390 and 375; in the built-in browser at
1440: library, cube (key turn caught mid-rotation, orbit drag, sticker drag turning the top layer, keypad, Undo),
2048, chess, solitaire, Lights Out, Minesweeper; at 390: library, cube with keypad, chess. Light theme viewed on the
library. Not viewed by hand: every one of the other game pages, Firefox and Safari (CSS 3D with `preserve-3d` is
standard in all three), a touch device (pointer events with `touch-action: none` on the stage).


## Margin instruments beside every rendered page — 2026-10-21

Sage asked for decorative art in the empty bands either side of the column on wide windows, in the site's own
voice (a computer wizard whose prized artifact is the prism), art that retracts as the window narrows and is
absent on phones; then asked for it on the project pages, the colophon and the other rendered pages too, and for
"less vectory, more human textures". `marginArt()` in `pages/lib/render.js` draws two tall inline SVGs (one per
side, the right one mirrored with its own arrangement) right after the top bar on every page the renderer emits:
the home page, the project pages, the withdrawn stubs, the library pages and the colophon. Not on the hand-written
product pages (Arcade, Tools, /bayzyl, Uncle Scam), which do not share this renderer.

The drawing: a brass survey rail ruled twice with ticks of uneven length, two violet filaments over a wide mist,
nine amethyst shards per side as grainy watercolour washes with pencil hatching and a soft halo, nine blooming
gold glints, circuit-like traces, ink spatter, a prism inside a twice-ruled ring of hand-placed dots that splits
a beam into the six wing colours, a small star chart, and a faint paper grain over the band. The hand comes from
SVG filters, all declared per side: `feTurbulence` plus `feDisplacementMap` wobble the ink, a second turbulence
grains the washes and bleeds their edges, blurs make the mist and the bloom. Positions are jittered by a seeded
generator, so every build is byte-identical. No raster, no text, no new requests; `aria-hidden`, pointer-transparent.

CSS (`.margin-art`, `src/site.css`): fixed to the viewport from the bar down, `z-index: 1` so the full-bleed
hairlines pass under it, width `(100vw - 1240px) / 2`, shown only from 1400px wide and 520px tall, scaled by that
band's width and the viewport height (78px wide at 1440×900, 175px at 1920×1080, 237px at 2560×1440; hidden at
1280 and below). The rail, filaments and rings draw once per load; the rest fades in after them; the three depth
layers drift with the scroll through `animation-timeline: scroll(root)` where supported, and stay still under
`prefers-reduced-motion`. Day mode follows the tokens, with the violet mist at a lighter opacity on paper.
Checks before the push: build and verify, edit-check 287, site-check 87 of 87 at 1440, 390 and 375, plus
screenshots of the home page (dark, light, 1440), a project page and the colophon at 1920 with no overflow and no
console errors. Tablets and small laptops get no art because the column already fills them.

## Build Big gallery refresh — 2026-10-20

The owner requested removal of inaccurate image labels and authorized the gallery refresh and publication.
`pages/bayzyl.html` now has no per-image captions in either collection. All 22 images were visually reviewed;
their alt descriptions describe the visible scenes without invented names, materials or construction methods.
The wood-lined bedroom, lava cascade, fortress courtyard, patterned hall floor and waterside buildings now
have accurate descriptions. The homepage Build Big image uses the same corrected hero description. Specific
help-page counts were removed because the displayed capture does not match the previous number.

The gallery retains all 17 builds and four demonstration images at their natural proportions. Its wider
two-column desktop layout becomes one column on phones, with larger opening and closing views, improved
spacing and a direct gallery link from the hero. `bayzyl/gallery.js` progressively enhances the image links
with a native dialog: full-frame viewing, previous/next controls, keyboard navigation, image counter, close,
focus restoration, scroll restoration, and loading/error feedback. The links still open original images
without JavaScript. No per-image tagline is shown in the dialog. CSS version: `20261020c`; script: `20261020b`.
Long command examples scroll within their feature instead of widening the page on narrow phones.

Local validation: build/static verification, all 23 workflow Node check scripts, the full local route gate,
86 browser checks at 1440, 390 and 375 pixels, and the real-server editor smoke test pass. The browser suite now
checks both collections, caption removal, viewer navigation, Escape, focus/scroll restoration and no-script
image links. Desktop/mobile gallery and viewer layouts were also inspected in the browser, including 320px
and 390px phone views with classic scrollbar space. Publication and
live-release verification are recorded separately. The existing homepage request estimate remains 48/20;
the gallery refresh adds no images or external dependencies.

## /bayzyl: pricing removed, gallery widened — 2026-10-20

Sage is not selling the clubs yet, so the "Ways to bring this to your kids" section (the four offers with prices
and the "prices are starting points" note) is gone from `pages/bayzyl.html`, with its `.offers`/`.offer` rules
from `pages/bayzyl/bayzyl.css` (cache key `?v=20261020a`). The clubs, Block by Block and about sections stay; the
meta description and the home page's Build Big paragraph now call building clubs "the idea behind it" instead of naming Build Clubs, Camp Weeks and hosted servers (`data/pages.json`). The gallery grew
from one lava-fortress set to 17 images: 12 new builds from Sage's `screenshots of my minecraft` folder (harbour at
sunset, glass city, pyramid, old town, temple cliff and gate, lava hall, blossom pagoda, lantern town, canyon ships,
fleet, map room) plus five fortress shots kept (hero, night, walls, spire, cave, mountain); hall, city, crane and
library were removed. New images are the game area of 3886×2692 CleanShot window captures (title bar, the mod
button in the top-right corner and the rounded corners cropped off), 1600 and 800 px WebP via
`cwebp -q 80/78 -metadata none`, 1600×953.

## Build Big in the navigation and on the home page — 2026-10-19

Build Big (the /bayzyl pitch page) is in the main navigation after Tools: in `pages/lib/render.js` (`bar()` and
`footer()`, label `nav.build_big` in `content/site.md`) and in the hand-written navigation of `scam.html`,
`tools.html`, `arcade.html`, `arcade/game.html`, `bayzyl.html` and `server/public/steam.html`. The home page has a
`build-big` section (`data/pages.json` → home, placed after `selected` in `projects.json` → layout): an Image + text
section with the lava fortress from the pitch page (`assets/minecraft/build-big-hero.webp` with 360/720/1080/1440
variants), two paragraphs taken from that page and a button to `/bayzyl`. The Image + text section type now takes an
optional button label and link, drawn like the Call to action's; the editor's form shows the two new fields. The home
page's first-view estimate rose from 47 to 48 requests (one more lazy image above the register). Checks before the
push: build/verify, the CI's 23 node scripts, the local gate, site-check 50 of 50 at 1440 and 390.

## Build Big with Bayzyl (/bayzyl) — 2026-10-16

A standalone pitch page for Bayzyl and the clubs built on it, published from Sage's approved mockup
("Build Big with Bayzyl"). It lives in `showcase/prismet-site/pages/bayzyl.html` with its own stylesheet,
self-hosted fonts (Baloo 2 and Atkinson Hyperlegible, SIL OFL) and 14 metadata-free WebP images under
`pages/bayzyl/`. It keeps the shared product shell above its own obsidian-and-lava face; day mode follows
the system preference. Wording is Sage's from the mockup: prices are starting points, Bayzyl stays MIT.

Wiring: `server.js` maps `/bayzyl` and `/bayzyl/` to `bayzyl.html`; `verify.mjs` knows the alias;
`gate.sh`, `product-routes-check.mjs` and `site-check.mjs` cover the route, its assets and the page at 1440
and 390. The Bayzyl project page links to it from its access links (`projects.json`). Local evidence before
the push: build/verify (26 pages), edit-check 287, portfolio 190, stories 421, product and Uncle Scam route
checks, the local gate, and site-check 50 of 50 in Chromium.

## Uncle Scam local receipt extension — 2026-10-04

The browser port follows the corrected native contract `3275077`: seventeen reference cases
for local-income, sales and property estimates, including their complete dollar and percent
receipt rows. The original federal/payroll/state receipt remains intact. A second paper receipt
adds the available ZIP-based figures and federal/state/local totals; an explicit rent/own choice
stays on the device and resets when the ZIP changes. The image download includes both available
receipts and their coverage notes.

New public files are additive: `scam-data/local-2026.json` and 889 `scam-data/zip-local/` shards.
Their 33,007 nonempty ZIP records come from government sources. The source years differ: 2026
local-income rates, IRS 2025 sales tables, and Census 2020–2024 property estimates. Local-income
coverage currently includes Maryland and Indiana counties and Ohio cities; ZIP sales rates
currently include Ohio. Missing coverage is not a zero-tax claim. A failed local-data request
leaves the first receipt usable and offers Retry. A successfully loaded file with no record for
the ZIP prints the shared model's explicit "not on file" receipt instead.

The corrected shared calculations distinguish an unknown ZIP from a known untaxed city, leave
uncovered local sales tax absent (including Alaska), identify simplified household assumptions,
and carry capped property medians into lower-bound totals and percentage rows. A combined bill
is a partial modeled estimate, not a precise household liability. The first receipt's existing
data and definitions were preserved by this extension.

`tools/uncle-scam/build-local-data.mjs` reproduces the government-source bundle. The data generation
recreates the local shard directory, so retain the committed release before refreshing it.
The static verifier checks these dynamically fetched assets and intentionally uncovered prefixes;
the live gate checks the new paths and table shape. Golden parity, race handling, device-only
choice/reset, missing-file fallback, export content and route checks are blocking CI tests.
Browser and production acceptance are recorded separately; source checks do not establish either.
Focused local checks: 474 arithmetic/data assertions, all seventeen native receipt cases in both
display modes, and fourteen UI behavior tests pass. New bundle and HTTP route checks pass.

## Financial explorer extension — 2026-10-04

The owner approved ten additional public statistics and three question presets. The current
published baseline is `25f738a` (Fly v38); this section describes the extension being validated.

- `/debt` adds real median weekly earnings, rent and home-price indexes, household debt service,
  bank credit-card delinquency, personal saving, top 1% and bottom 50% wealth shares, fiscal-year
  federal receipts, and net interest as a share of receipts. Official source definitions, dates,
  units, population coverage and estimate labels travel with the data.
- Three chart presets explore wealth distribution, household payment burden and federal interest
  costs. Comparisons use compatible units and exact common observation dates; the table and CSV
  reproduce those dates. URLs preserve the complete comparison, period, per-person and question
  state. Manual changes clear a question label that no longer describes the view.
- Default `/api/debt` preserves the original version-1 contract: 43 metrics and nine groups.
  `?catalog=expanded` opts into 53 metrics. Both projections share the bounded refresh cache;
  new-source failures do not alter the legacy catalog's source list or status. Updated UI assets
  use a coordinated cache version to avoid mixing old and new modules.
- Interest/receipts uses an exact fiscal-year-date join with a positive denominator. Real weekly
  earnings cannot be treated as nominal totals or divided by population. Different price-index
  bases and percentages with different denominators are excluded from automatic comparisons.
  Wealth shares are official distributional estimates, not a quarterly census.
- Chart axes use readable intervals, percentage padding never hides negative observations, and
  comparison readouts identify both series. Missing data and unmatched dates have distinct states.
  Cached catalog reads have a separate bounded request budget from forced upstream refreshes.
- Uncle Scam native features remain a separate active lane. This extension does not change
  `/scam`, the native app, cloud-account activation or the previous debt-growth definitions.

Local verification: build and static verification passed; editor287, portfolio189 and story421
checks passed; the complete pure/API/route suite passed 101 Node test entries. The local gate
passed both catalog contracts and protected routes. The overlay includes `debt-discovery.js`.
A fresh official-source response returned 49 current, four stale and zero missing measures;
all ten additions were current. Independent source/math/compatibility review passed. Fresh
manual visual acceptance and production deployment verification are recorded separately.

## Current release candidate — 2026-10-04

Sage authorized publishing the accumulated website work on 2026-10-04. This section supersedes the
historical candidate/status paragraphs below; deployment evidence will be recorded after the live gate.

- Marcellus, the purple/gold prism with separated rainbow beams, and generated crystal decoration remain
  the approved visual direction. Real project evidence stays separate from decorative artwork.
- Six homepage project chapters and eight project portfolios now include scrollable screenshot galleries
  with accessible full-image viewing. The Minecraft plate has eight selected real views, preserving the
  original historical attribution rather than inventing authorship.
- `/arcade` is the native-style library: 19 browser games, Brick Bench, and Debt/Steam lenses. Each playable
  route uses the shared shell. Native rules, seeded fixtures and tile art were reused where available.
  The App Store link is `https://apps.apple.com/us/app/kaleidescope/id6785993194`.
- `/debt` exposes 43 metrics in nine groups, with sources, dates, stale labels, search, pins, details,
  comparisons and CSV export. Mixed frequencies are labeled; unavailable upstream observations are not
  invented. `/steam`, `/scam`, `/api/wordle`, `/rtc` and the editor remain supported.
- All games save locally. Only 2048, Minesweeper and Lights Out implement the portable native save schema.
  Other facets use browser-only saves. Imports validate and back up displaced sessions before replacement.
  Lights Out supports cooperative browser rooms; cross-network reliability is not established by unit tests.
- Cloud progress is optional and unavailable unless `ARCADE_SUPABASE_URL` and
  `ARCADE_SUPABASE_PUBLISHABLE_KEY` are configured and the migration in `server/migrations/` is applied.
  The website deployment does not apply that migration or create accounts. Native transfer changes were
  checked in unsigned local builds in the app checkout; they are not a released native app update.

The release gate includes pure engine/native-fixture tests, save/API/signaling contracts, debt and route
checks, portfolio/editor contracts, and the overlay archive. `assemble-overlay.sh` and `push-overlay.py`
must both include every top-level server module; the old base image lacks the new modules. Use the normal
main-branch GitHub workflow and its complete `tools/deploy/fly.toml`.

Fresh pre-release reconciliation: remote main is `d74c03e`, deployed Fly release is v35
(`site-37-d74c03e`), and the live editor reports its source branch as main with no remote drafts.
The older preview-artifact and Mac-copy notes below are historical, not competing deployment sources.

Pre-publication evidence: build/verify passed (25 pages, 1,330 files, 163 images, 1,346 URLs). Editor287,
portfolio189, core Arcade235, library162, card/workshop169, room lifecycle8 and Uncle Scam372 assertions
passed, alongside41 board and18 debt tests, native puzzle/Catan fixtures, API/signaling and product-route
suites. The complete local deployment gate passed, including all20 playable routes,43-metric schema,
WebSocket101 and the shipping daily-word response. The overlay archive was inspected for all9 server
modules and20 game modules. Independent desktop dark-mode visual review passed the supplied Firefox
Arcade/chess captures; a chess move was exercised. Full390px/light-theme, Debt/Minecraft and two-browser
room acceptance remain unverified because user activity interrupted the shared native-browser slot.
The build request-budget heuristic counts below-fold lazy galleries; no new measured performance claim is made.

For whoever takes over Sage Deutschle's website: Sage, a future Claude session, or Codex. Read it all before you
touch production. This repository is public: no secrets, tokens, host names, IPs or other people's names belong in
it, in this file included.

## 1. Where things stand

| | |
|---|---|
| Live | https://prismet.xyz, Fly app `prismet-site-restless-horizon-217`, release **v22** (2026-10-03 18:17 UTC), image tag `site-11-0ca1c66`, built from `main` at `0ca1c66` by the GitHub Action: the first automatic deploy |
| Source of truth | this repository, `showcase/`, on `main` (merged from `claude/funny-wozniak-4j636o` through [PR #2](https://github.com/sagedeutschle/Bayzyl/pull/2) on 2026-10-03) |
| Deploys | the GitHub Action `site` (`.github/workflows/site.yml`): every push under `showcase/` builds, verifies and gates the site; from `main` it deploys to Fly. The `FLY_API_TOKEN` secret is set (Sage, 2026-10-03); every commit to `main` under `showcase/` now goes live by itself |
| Editing | https://prismet.xyz/edit: enter the PIN, edit, Publish; the server commits to `main` with its stored token and the Action deploys. Guide: `showcase/EDITING.md`. Both secrets set (2026-10-03, synced to Fly; `/api/edit/status` reports `configured: true`) |
| Preview with Edit mode | https://claude.ai/artifact/C51vasTVQgxsp6JLJjccCv (private; the round-3 build). Its database (`edits`, `layout/main`) is empty as of 2026-10-03; the `/edit` page supersedes it for words |
| Decisions only Sage can make | `showcase/prismet-site/ASK-SAGE.md` (wording claims, captures, authorship, `PROJECTS_URL`, the Mac copy, Volhaven) |
| In flight elsewhere | Codex (at Sage's request) holds a local, unpushed candidate limited to `content/work` reconciliation, selected asset metadata, the `/privacy` and `/support` pages and route coverage. The server already maps those two routes (v22); the pages themselves are not in the repo yet |

What a visitor gets today: the workshop redesign (rounds 1–3), Sage's wording verbatim, Sage's v18 type, every
protected route intact, the two privacy leaks of the old server closed.

## 2. Rules

1. **Sage's wording goes in verbatim.** `content/site.md` above the "2026-10 redesign" comment and every
   `content/work/*.md` are Sage's. Agents add new keys below that comment and flag them as proposed; they do not
   rewrite Sage's lines. Sage edits anything through `/edit`.
2. **Real visuals only.** Screenshots and renders of the actual work; cropping, resizing, masking a private string
   and re-encoding to WebP are fine. No mockups, generated images, collages or device frames as project evidence.
   **Sage's 2026-10-04 exception:** original generated magical imagery is authorized for decorative website
   ornaments (violet crystalline refraction, light wisps and gold sparks). Keep it visually separate from project
   screenshots and claims, decorative to assistive technology, and local until deployment is approved.
3. **Privacy.** No host names, IPs, mesh addresses, emails, account names, Steam ids, clipboard text or other
   people's names on the site or in this repo. `verify.mjs` enforces the mechanical part on every build; the word
   list of host names lives outside the repo (secret `PRISMET_PRIVATE_WORDS` or `PRISMET_PRIVATE_FILE`).
4. **Never break these routes:** `/api/wordle` (the shipping apps hard-code it; JSON shape
   `{"answer","date","sourceName"}`), `/rtc` (WebSocket signalling), `/steam` and `/debt` (linked from the app's
   Settings; they load `/style.css`, `/steam.js`, `/debt.js`, `/icon.svg`, `/manifest.webmanifest` from the
   server's `public/`). The build must never emit those names; `verify.mjs` refuses them, `gate.sh` probes them.
5. **Production.** Sage's own edits deploy themselves through the Action; that is the point. An agent still needs
   Sage's explicit yes in its session before it merges to `main`, pushes an image or runs `fly deploy`, and never
   deploys someone else's unfinished work from an old checkout.
6. **Before a manual deploy, collect every source of edits:** `main`, the preview's database, and whatever Sage's
   Mac still holds that was never pushed (section 9).

## 3. Map of the repository

| What | Where |
|---|---|
| The renderer | `showcase/prismet-site/pages/lib/render.js`: words + data → HTML, pure, shared by the build, the editor's preview and the tests (`edit-check.mjs` holds the two to the same bytes) |
| The site generator | `showcase/prismet-site/build.mjs` (zero dependencies; `--preview` writes `dist-preview/` with the artifact editor, so `editor.js` never lands in `dist/`) |
| Build check | `showcase/prismet-site/verify.mjs`, run by the build: no editor code, no inline scripts or handlers, every `<img>` with width/height/alt, every link resolving in `dist/` or https (extension-less internal links allowed: `/steam /debt /edit /privacy /support`), no reserved file name, no TODO, no private string; prints the home page's request budget |
| Wording | `showcase/prismet-site/content/site.md` (home, labels, colophon) and `content/work/<slug>.md` (title, subtitle, tag, status, year, role, summary, facts, highlights). Format: `## key` headings, text under them, `*gold*`, `**bold**`, `- ` lists, `- Label: Value` facts, `{placeholders}` |
| Structure, images, links | `showcase/prismet-site/data/projects.json` (`room`, `tier`, `hidden`, `related`, `aliases`, `cover`, `gallery`, `shotAlts`, `doorFacts`, `steps`, `tiles`, `rack`, `eras`, `layout`, `featuredOrder`, `skills`) |
| Styles and script | `showcase/prismet-site/src/site.css`, `src/site.js` (preview editor: `editor.js`, `editor.css`) |
| Standalone pages | `showcase/prismet-site/pages/` copied verbatim into `dist/`: `edit.html` + `edit.js` + `edit.css` (the editor), `robots.txt`; `scam.html` + `scam.js` + `scam-calc.js` + `scam.css` + `scam-seal.svg` + `scam-data/` (the Uncle Scam lens at `/scam`: a tax receipt worked out in the browser; data rebuilt by `showcase/tools/uncle-scam/build-data.mjs`, checked by `tools/tests/scam-check.mjs`; the salary and ZIP code never leave the page). Future: `privacy.html`, `support.html`, `legal.css` |
| Site images | `showcase/assets/{ai,bench,helm2,icons,live,minecraft,prismet,web,worlds,og,fonts}/`; width variants `<name>-{128,192,360,720,1080,1440}.webp` beside their sources; register thumbnails `<cover>-thumb.webp` |
| Captures not on the site | `showcase/shots/<project>/`; `shots/README.md` ranks what only Sage can capture |
| The server | `showcase/server/` (section 7) |
| Deploy tooling | `showcase/tools/deploy/`: `assemble-overlay.sh`, `push-overlay.py`, `gate.sh`, `check-routes.sh`, `scrub-public.sh`, `fly.toml` |
| Tests | `showcase/tools/tests/site-check.mjs` (44 browser checks), `edit-check.mjs` (126 checks of the editor's parser, writer and client), `edit-smoke.mjs` (the editor in Chromium with GitHub mocked) |
| Other tools | `showcase/tools/image-variants.mjs`, `shoot-og.mjs` (the share image), `prismcode-shots/` |
| The workflow | `.github/workflows/site.yml`, `.github/dependabot.yml` |
| Reviews and asks | `showcase/prismet-site/REDESIGN-REVIEW.md` (round 1), `ROUND2-REVIEW.md`, `ASK-SAGE.md`, `showcase/EDITING.md` |
| Fiverr | `showcase/fiverr/`: a separate workstream. As of 2026-10-03 the local receipt on Sage's Mac reports all four gig drafts complete (V2 copy and images, skills, the co-developed portfolio credit), nothing published, identity and W-9 with Sage |

## 4. How the site is built

- `node showcase/prismet-site/build.mjs` writes `dist/` and must end with
  `built 13 project pages + 5 withdrawn stubs + index + colophon` and a `✓ verify` line. It reads WebP headers for
  image sizes, emits `srcset` from the width variants, appends `?v=<content hash>` to every asset URL (the server
  caches those for a year), copies fonts, the share image, `favicon.ico` and `pages/`.
- Content keys are mandatory: a missing key in `site.md` fails the build. The editor never deletes keys.
- After adding or replacing an image: build, `node showcase/tools/image-variants.mjs`, build again, commit the
  variants. Replacing a source means deleting its old variants first; they are not regenerated when present.
- Tests: `node showcase/tools/tests/site-check.mjs` after a build (needs Chromium; see Gotchas), `edit-check.mjs`
  (Node only), `edit-smoke.mjs` (Chromium). The Action runs all of them.
- Budgets at 2026-10-03: home first view 19 requests at 1440 (14 at 390), flagship pages 505/443/429 KB on a full
  scroll, no image drawn above 2× its CSS width, CLS under 0.01, axe clean in both modes. Fonts are 213 KB.

## 5. The design, in short

**2026-10-04 portfolio expansion (latest local candidate, unpublished):** Broad product engineering hiring
portfolio, retaining the approved Marcellus/purple/gold prism and crystal hero. Six homepage project chapters
now show 36 selected views; eight project pages carry 40 curated views in total. Native horizontal galleries
have captions/evidence labels, position ranges, previous/next buttons and full-resolution links. A native dialog
adds keyboard navigation, Escape, focus return and contained full-image viewing. Annotated editor previews
keep normal editing behavior. New employer CTA is "Discuss a role" via the existing LinkedIn link; Fiverr remains.
Prismet evidence remains co-developed; PrismCode badges explicitly say "Scripted demo". Original authored work
copy and protected tool source are unchanged. Twelve imported base images plus 44 responsive variants total
3,446,008 bytes; private selection provenance is outside this public repository.

Build/verify: 22 pages, 151 image references, 1,244 URLs. Portfolio contracts 188 and editor contracts 287 pass.
Desktop Firefox has exercised a gallery image and dialog next/arrow/Escape navigation. Final viewport captures,
mobile/light-theme gallery checks and scroller endpoint checks remain pending: the user's active native browser
session was preserved. The request-budget heuristic is 47/20 because it counts below-fold lazy gallery images;
this is not a measured first-view network result. No push, merge or deployment. A new Arcade/native-app Debt
Clock expansion is under source research and brainstorming only; those features are not implemented here.

**2026-10-04 prism restoration and spectrum correction (latest local candidate):** Keep a prominent
gold-edged prism in the open center of the generated crystal crescent. It must stay visible at desktop and
phone widths. A pale incoming beam separates into six distinct red/orange/yellow/green/blue/violet bands;
header mark and favicon match this spectrum. The overall artwork remains predominantly purple with gold
highlights. Pointer input tilts the prism and spreads the fan; static reduced-motion/touch/editor guards remain.
The category navigation strip stays below. Final Firefox desktop and 390px views show both artwork and prism;
desktop light theme and pointer response also checked. Build/verify and 287 editor checks pass. Not deployed.

**2026-10-04 placement correction (local, unpublished):** Sage liked the generated crescent but found that
section layers hid it. It now occupies a reserved hero illustration column beside the introduction, at full
opacity without masks or a diagram veil. The six category destinations use a compact navigation strip below;
the hall SVG remains in source but is hidden on this homepage and its animation handlers are skipped. One
full ornament sits beside the tools heading in normal flow, replacing three clipped section accents. Marcellus,
purple/gold branding and input-driven artwork motion remain. Build/verify and editor checks pass; current
Firefox visual acceptance is still pending because another session owns that browser.

**Latest direction, 2026-10-03 (local candidate, not deployed):** Sage explicitly chose **Marcellus** as
Prismet's preferred font going forward, superseding the font restoration below. Use it for the brand, headings,
navigation and prose; reserve monospace for code and technical metadata. The current local layout pass retains
slate, chalk and brass, tightens the hero and directory, moves the tools after featured work, and develops a
purple-dominant refracting prism with restrained gold and pointer-responsive light. Preserve reduced-motion,
touch and keyboard use. The logo direction is inspired by the prism/refraction idea of Dark Side of the Moon.
This is a new direction, not permission to restore the withdrawn palette, sun-cycle or foliage designs.

**2026-10-04 local iteration:** Sage approved that direction and asked for more dynamic decoration in the
empty areas. The homepage now adds asymmetric purple rays and angular glass geometry around the hero, alternating
optical rails in the margins, and segmented spectral dividers. Fine-pointer and scroll input move only decorative
layers; touch, reduced-motion and editor previews retain static artwork. Decoration is inline, adds no asset
requests and stays off project-detail and standalone tool pages. This candidate remains unpublished.

**Later 2026-10-04 local iteration:** Sage requested less generic vector decoration and explicitly asked for
image generation. A generated amethyst/quartz crescent with violet filaments and gold glints now replaces those
background vectors. `assets/magic/enchanted-optics.webp` supplies the hero and small cropped ornaments at three
section boundaries, using the same pointer/scroll motion. The transparent, lossless asset is 1,158,116 bytes;
smaller exports damaged its soft edges. Project imagery, Marcellus and the small prism logo are preserved. Build
and editor checks pass; artwork itself was visually reviewed, while a fresh full-page browser review is pending.

**Earlier restoration, 2026-10-03:** On 2026-10-03 an agent tried a blue-green palette with
Marcellus, then a "prism and glass" sun cycle, then (unmerged, PR #16) a leaf-wreath emblem. Sage withdrew all of it:
"revert the site back to what it was before we got rid of yellowness, except keep all the uncle scam stuff".
`src/site.css`, `src/site.js`, `pages/lib/render.js` and `assets/fonts/` are back to their state at `115097e` (slate,
chalk and brass; Unbounded, Hanken Grotesk, Martian Mono; the hall plan), plus one line in `render.js` for the Uncle
Scam tile. The withdrawn work is in the history (`fc8bc34`, `353ec7c`) and on the branch `claude/living-emblem`. Kept
from those days: the Uncle Scam lens (`/scam`, its data, tests and the `https://api.usaspending.gov` CSP entry) and the
wording Sage asked for (the hero and description say developer tools, the sixth wing is Developer Tools, the hire line
is Developer tooling setup).

The site is **a workshop and the register it keeps**. The home page opens on a hall plan, six wings (Sage's six
categories) around a rotunda with the prism in its floor; each wing filters the register. Then four doors (Bayzyl,
Prismet, Helm, PrismCode, each with one signature module built from its own material), the register (a ledger grouped
Principal / Records / Cabinet with a seek line, thread ticks, a stack column and honest access links), one captioned
plate, the lenses, About and Hire. Every record shares one skeleton; `room` gives it its material and module: `bench`
(nine real Bayzyl commands with a tower elevation drawn from the numbers in two of them), `arcade` (the tile wall),
`bridge` (the Helm rack in Helm's own header grammar), `museum` (the era dial), `notebook` (the PrismCode schematic),
`observatory`, `council`, `cabinet`. Type, since round 3 ("less claudy, more Sage"): Unbounded for names and headings,
Hanken Grotesk for reading, Martian Mono caps for labels and data, the three faces Sage chose for v18; no serif, no
italic. Night is slate and chalk, day is cloud and ink, brass for labels, amethyst for what runs live. No textures, no
glows but the plan's lantern. Reduced motion shows finished states; everything works without JavaScript.

Hidden records (`"hidden": true`, a `noindex` stub at the old URL): Wizard King's Decree, WoW Sidepanel, Yggdrasil,
Westeros for UEBS 2, Helix Research Desk.

## 6. Editing the live site yourself (the self-serve layer)

**For Sage.** Open https://prismet.xyz/edit, enter the PIN, change any field, press Publish. The page
commits the file to `main` and watches the build; "Live on prismet.xyz" means done, about three minutes. The same
happens for any file edited on github.com. `showcase/EDITING.md` is the full guide, including which file holds what,
how to hide or add a project, how to add a screenshot, and how to undo (revert the commit on GitHub).

**What the Action does** (`.github/workflows/site.yml`, actions pinned to release commits, Dependabot keeps them
current, jobs time out at 15–20 minutes, deploys are serialised):
1. `build`: builds the site (verify included), runs `edit-check.mjs`, installs the server from its lockfile, starts
   it with the new build and runs `gate.sh` against it, `/api/wordle` included. A failure stops here; nothing
   changes on the site.
2. `browser-check`: `site-check.mjs` and `edit-smoke.mjs` in Chromium. Reported, not blocking.
3. `deploy` (only `main`, or a manual run with "deploy" ticked): assembles the overlay, pushes the image, deploys
   with the app's `fly.toml`, runs `gate.sh https://prismet.xyz live`. It runs in the GitHub environment
   `production`; add a required reviewer there if you ever want a manual approval step.

**Secrets** (repository Settings → Secrets and variables → Actions):
- `FLY_API_TOKEN`, required. A deploy-scoped token for the app, made on a machine logged into Fly as Sage:
  `fly tokens create deploy -a prismet-site-restless-horizon-217 -x 17520h -n github-actions`. The cloud session
  could not create one (its own token lacks that permission), so this is Sage's step. Rotate by creating a new one
  and replacing the secret; revoke the old with `fly tokens revoke`.
- `PRISMET_PRIVATE_WORDS`, optional: comma-separated host names and other words the build must refuse.

- `EDIT_GITHUB_TOKEN` and `EDIT_PIN`: the edit page's token (a fine-grained personal access token, one repository,
  Contents read and write, Actions read, up to a year's expiry) and the PIN (6+ characters). The deploy job stages
  both on Fly (`fly secrets set --stage`) before each deploy; change either by editing the secret and deploying.

**Security model.** The GitHub token lives only on the server (`showcase/server/edit-api.js`); the browser never
sees it. The page is public but inert without the PIN. A correct PIN sets an HttpOnly, Secure, SameSite=Strict
session cookie for eight hours; sessions live in the server's memory and die with a restart. Wrong PINs are limited
to five per address per fifteen minutes and twenty-five from anywhere per hour, with constant-time comparison. The
server proxies only an allow-list: list, read and write files under `content/` on one branch of one repository,
and read a workflow run; writes need the file's current sha and a custom request header (CSRF). The page's CSP
allows connections to the site only. `robots.txt` and a `noindex` meta keep it out of search. Whatever is written
still passes `verify.mjs`, the server gate and the live gate before it is served, and the build escapes all text.
The workflow holds `contents: read`; the deploy job alone sees the Fly token and the two editor secrets. `main` is
not branch-protected on purpose: required status checks would reject the editor's direct commits, and the gate
after the commit protects the site.

## 7. The server

- Source: `showcase/server/` (`server.js`, `signaling.js`, `wordle-daily.js`, `project-*.js`, `data/`, `public/`,
  `package.json` + lockfile; one dependency, `ws`). Extracted from the Fly image on 2026-10-03; `README.md` there.
- Runs as `node server.js` in `/app` of the image (Node 22 Alpine). Static lookup: `site/` (the build) first, then
  `public/` (the old tools). Refuses to start without `site/index.html`.
- Routes: `/healthz`; `/api/wordle` (proxies the daily word); `/api/steam` (needs `STEAM_WEB_API_KEY`);
  `/api/projects` (the bundled catalog); `/api/edit/*` (the editor: PIN session and GitHub proxy, `edit-api.js`,
  env `EDIT_GITHUB_TOKEN`, `EDIT_PIN`, optional `EDIT_REPO`, `EDIT_BRANCH`); `/rtc` (WebSocket); `/steam`, `/debt`, `/edit`, `/privacy`, `/support`
  map to `<name>.html`; `/shots/*` answers 404 (v21); everything else static.
- Headers on every response: CSP (`script-src 'self'`, `style-src 'self' 'unsafe-inline'`, `connect-src` self +
  Steam + Treasury), HSTS, `X-Frame-Options: DENY`, nosniff, referrer and permissions policies,
  `vary: accept-encoding`. Cache: `public, max-age=300`; `?v=<hash>` site files `max-age=31536000, immutable`.
- Rate limits per IP per minute: static 600 (plain-text 429 with `retry-after`), wordle 30, steam 12, rtc 20.
- Env on Fly: `PORT=8080`, `GITHUB_USER=sagedeutschle`; secret `STEAM_WEB_API_KEY`. `PROJECTS_URL` and
  `PROJECTS_CACHE_MS` were lost in the v19 incident; their values are only on Sage's side (ASK-SAGE).
- Patches carried on top of the v13 base image: v21 (`/shots` retired and whited out of the image, the Steam page
  scrubbed of the Steam id, rate limit, vary, immutable caching), v22 (`/edit`, `/privacy`, `/support`) and v23 (the
  edit API in `edit-api.js`). `assemble-overlay.sh` builds the layer from the repo: `server.js`, `edit-api.js`,
  `site/`, the two scrubbed Steam files, `whiteouts.txt` with `public/shots`. Any other server file that changes must be added to it.

## 8. Deploying

- **Normal:** merge or commit to `main`; the Action does the rest (section 6). Tags are `site-<run>-<sha7>`.
- **From a cloud session, by hand** (needs Sage's yes): build with the private word list, run the three tests,
  `showcase/tools/deploy/assemble-overlay.sh <dir>`, run the server from `showcase/server` with `site/` = `dist/`
  and `gate.sh http://127.0.0.1:18081 local`, then `FLY_API_TOKEN=… python3 showcase/tools/deploy/push-overlay.py
  <dir> <tag>` (`DRY_RUN=1` lists the layer without pushing) and, from `showcase/tools/deploy/`,
  `fly deploy --image registry.fly.io/prismet-site-restless-horizon-217:<tag> -a prismet-site-restless-horizon-217`,
  then `gate.sh https://prismet.xyz live`. Fly's remote builder and Docker are unavailable in the cloud session; the
  overlay (base image plus one layer) is how every deploy since v14 was made.
- **Always deploy with `showcase/tools/deploy/fly.toml`.** v19 (2026-10-02) was deployed with a minimal toml and
  `fly deploy` stripped the HTTP service and env from both machines: 503 for 13 minutes until v20.
- **Rollback:** revert the commit on GitHub (the Action redeploys), or `fly deploy --image <earlier tag>` from the
  `fly.toml` folder. v21 is `redesign-20261003-1`, v20 `redesign-20261002-1`, v18 `redesign-20261001-5`, the
  original v13 `deployment-01KYE5MM868CFCAWKRR3N9CKB1`.
- **Checks:** `gate.sh` is the pass/fail list; `check-routes.sh` prints status, type, size and cache-control of
  every route for a before/after comparison.

## 9. Waiting on Sage

1. **The editor token never expires** (made without an expiry on 2026-10-03). Regenerate it with a one-year expiry when
   convenient and update the `EDIT_GITHUB_TOKEN` secret, then run the workflow once.
2. **The Mac copy** of `~/Desktop/GtrktscrB/business/showcase` was never pushed: a different `projects.json` and
   `build.mjs`, seven project copy files, seven Mac-only projects, 29 assets, `ART-CANON.md`, more Long Now captures.
   Codex is reconciling `content/work` from it; the rest is still Sage's call.
3. **Wording claims the studio could not verify**, listed with file and line in `ASK-SAGE.md`: "three live-data
   lenses", "Watch", "(see Agent Ops)", "237 Python tests", "28 QML faces", the VSCODIUM and Install facts,
   "Prismet" vs "Prismet Arcade", "co-developed", "Godot", Catan, the HOI4 observer console.
4. **Who built the Minecraft server builds** in `fiverr/screenshots/02-minecraft/`. The plate's caption says only
   "A night build on a Minecraft server I ran."
5. **`PROJECTS_URL`** (the old gist catalog): restore on Fly or drop.
6. **Volhaven / Velthir**: nothing in the repo; the 10-01 Fiverr spec excludes it from public surfaces.
7. **Captures that would strengthen the site**: `shots/README.md`, ranked.
8. **Git history** still holds the captures removed for privacy (Helm iPhone screens, the Fleet face, the WoW
   character screen, the unmasked PrismCode plates, Steam Rewind with the id). Rewriting history is Sage's call.
9. **The `/privacy` and `/support` pages** (Codex's candidate): the server routes exist; the pages go in
   `showcase/prismet-site/pages/` and must pass `verify.mjs` (no inline scripts, images sized, links resolving, no
   external fonts, no emails or host names). Add them to `gate.sh` when they land.

## 10. Known issues and backlog

- The share card loses the name in platforms that crop to a square (Slack compact, WhatsApp); large cards are fine.
- Fonts are 213 KB on every first visit.
- Register chips leave one orphan around 690px and 1090–1270px wide.
- The torus formula ring for Bayzyl was tried and dropped (unreadable around a circle).
- `/debt` wraps its headline figure at 390 and neither old tool links back to the home page beyond the brand mark
  (both in `showcase/server/public`, Sage's tool code).
- The `/edit` page (the editor: site tree, live preview, inspector) edits words, section and record order, hiding, featuring, records and design tokens, as a draft published in one commit. One element can carry its own style per width (`data/styles.json` → `pages/lib/styles.js`: an allow-list of properties, three tiers, base / 900px / 600px; the site marks styled wording with `data-s`). Pages and home sections come from a section library (`data/pages.json` → `pages/lib/sections.js`); images are added in a media library and travel with the publish to `assets/uploads/` (`pages/edit/media.js`; the server checks each is a WebP without metadata); the History tab opens a past revision as a draft (`/api/edit/history`, `?ref=`). Not yet: deleting images, scheduled pages, animation, structure of the built-in pages. Its parts: `pages/edit.html|js|css`, `pages/edit/{store,preview,panels}.js`, the renderer it shares with the build in `pages/lib/{render,format,theme}.js`, `data/theme.json`, `server/edit-api.js` (`/api/edit/commit`, `/api/edit/draft`), `tools/dev-editor.mjs` (the editor on a laptop against the checkout), `tools/tests/fake-github.mjs`.
- The preview artifact's Edit mode still writes to the artifact database; `apply-edits.mjs` applies those if ever used.
- The Fiverr `render.mjs` draws the Volumes face where the Fleet face was; re-render the gig board before using it.

## 11. Gotchas

- **The cloud session's production guard** refused a registry push once even with Sage's approval in the
  conversation; it went through after Sage repeated the instruction. Say what you are about to do and why.
- **`pkill -f "node server.js"` kills your own shell** when that text is in the same command. Keep the pid instead.
- **Chromium/Playwright** in the cloud session: `/opt/pw-browsers/chromium-1194/chrome-linux/chrome`, module at
  `/opt/node22/lib/node_modules/playwright/index.mjs`. Through the agent proxy, launch with
  `proxy: { server: process.env.HTTPS_PROXY }` and pin the proxy CA's key with
  `--ignore-certificate-errors-spki-list=<sha256 of the key in /root/.ccr/agent-proxy-ca.crt>`;
  `ignoreHTTPSErrors` alone drops one request in six. `www.prismet.xyz` is not reachable from the session.
- **`fly tokens create`** is not authorised for the session's token; Sage makes deploy tokens.
- **Subagents cannot write report files** into the scratchpad; have them return the report as their final message.
- **ImageMagick 6 ignores `-quality` for WebP**: use `-define webp:method=6` (and `webp:target-size=N` to cap).
- **Google Fonts is reachable through the proxy**; `pip install fonttools brotli` works for re-subsetting.
- **`_`-prefixed file names** cannot be published to the preview artifact; `index.html` cannot be listed in `files`.
- **The build fails on a missing content key**; the editor never removes keys, but a hand edit on GitHub can.

## 12. History

- v13 (2026-07-26): Sage's original site and server. v14–v18 (2026-10-01): the first redesign attempts, each the
  base image plus one layer. v19/v20 (2026-10-02): the workshop redesign, round 1, and the fly.toml incident.
- v21 (2026-10-03): round 2 (six-station studio: surveyed plan, doors, Bayzyl elevation, seek line, thread ticks,
  responsive images, cache-busting, verify, alt text, aliases, case notes, share card, favicon, privacy fixes in the
  tree), round 3 (Sage's type), and the v21 server patch. Approved by Sage ("deploy it claude").
- v22 (2026-10-03 18:17): the self-serve layer (section 6), merged to `main` through PRs #2, #7 and #8, deployed by
  the GitHub Action once Sage set `FLY_API_TOKEN`. `/edit` live; `gate.sh https://prismet.xyz live` passed.

## 13. First steps for the next agent

1. `git fetch`; confirm `main` builds and the Action's last run is green.
2. `fly releases -a prismet-site-restless-horizon-217` and `gate.sh https://prismet.xyz live`.
3. Read `ASK-SAGE.md` and the "Waiting on Sage" list; ask, don't guess.
4. Before any change to wording, check with Sage whether Codex's reconciliation has landed.
5. Never merge, push an image or deploy without Sage's yes in your own session.
