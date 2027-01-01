# Playing with friends

Choose **Casino → Play with friends**. The same button appears at Dice Duel and Blackjack. On a small screen it reads **Friends**.

- **One screen** — Choose Dice Duel or Open 21, two to four seats, and an ante. Enter different names and pass the controls to the highlighted player. Tap your dice to roll or reroll both. Tap your cards to deal or hit. Drag the felt to move the camera. The action buttons work without 3D.
- **Seat totals** — Tap a player's name or chip count to inspect their hand and total. In landscape on a phone, tap **Seats** to see everyone’s totals.
- **Separate devices** — The host Mac needs Node.js 24.2 or newer. Extract the full kit, keep `Station` next to `Host Private Room.command` and double-click the launcher. On a trusted home network, open the printed address and choose **Casino → Play with friends → Private room**. Create a room, then share its invite link directly with your friends. Each guest opens the link on the same network and enters a different name. The host starts play, advances rounds and starts rematches.
- **End play** — Choose **Leave table**. If a guest leaves, everyone else returns to the lobby. If the host leaves, the room closes. Leaving the tab or losing contact for two minutes can release a seat. A refresh loses that seat. Press Control-C in the host terminal to stop the server and close all rooms.

Each player starts with 100 play chips. Each round, all funded players pay the same ante. Pairs beat mixed rolls in Dice Duel. In Open 21, everyone sees all hands and the nearest score to 21 without going over wins. The winners split the pot in turn order. If every hand busts the antes return. The first seat rotates. A player with less than the ante sits out. The last funded player wins the game. Table chips have no cash value and never affect solo play.

### Local preview

The private web host uses unencrypted HTTP. Anyone on that network with the invite link can take an empty seat before the game starts. Use nicknames. Keep the address and link within a trusted network. The server stores seats and games in memory. It accepts the loopback address or a specific private IPv4 address assigned to this machine. It has no public relay.

To play in two browser windows on the host Mac, run `./"Host Private Room.command" --loopback` in Terminal from the extracted folder. Only that Mac can open the printed address.

From a source checkout, use Node.js 26 to build with `node build.cjs` in `showcase/tools/station`. Run `./friends/"Host Private Room.command" --loopback` on a Mac or `node friends/room-server.mjs` for the same local preview. To use other devices, omit `--loopback` from the launcher or pass the Mac’s private IPv4 address to the server with `--host`. The ordinary site and standalone HTML include shared-screen play only. The optional server injects the client when serving the web page. Do not add the client or server to the offline build.

### Checks

After building, use `node --test friends/rules.test.mjs friends/room-server.test.mjs` for the rules and server. Use `node friends/friends.test.mjs` for the local browser flows with Playwright. Set `CHROMIUM` to a headless Chromium executable if needed. The tests create short-lived loopback servers, open isolated browser contexts and save captures under `qa/friends` or the directory specified by `ARC_QA`.
