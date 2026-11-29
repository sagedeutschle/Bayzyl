# Bayzyl for Fabric 26.3

Use Minecraft Java Edition 26.3, Java 25, Fabric Loader 0.20.1 and Fabric API 0.167.0+26.3. Extract this ZIP and put the Bayzyl JAR alongside Fabric API in the instance's `mods/` folder. For a dedicated server, install them on the server. For an Essential-hosted world, install them in the host's **Fabric** game instance alongside the 26.3 Fabric edition of Essential. The preceding Bayzyl release was tested with Essential 1.5.2 in a local integrated world. Follow Essential's instructions for matching your friends' mod lists. Back up the world before editing.

Allow commands in the hosted world or grant the builder operator permissions. Use `/bayzyl help` to see the available commands. Mark two corners with `/corner1` and `/corner2`, run `/set minecraft:poplar_planks`, and try `/undo`. Run `/redstoneaudit` on a selected circuit, `show <n>` to inspect a finding, `fix <n>` on an offered repair, or `suggest` for ideas.

The Fabric edition provides its own builder commands. It keeps eight edits of session history and limits each edit to 8,192 blocks. Clipboards and undo preserve block entity data, including sign text and container contents. Undo checks for intervening edits before replacing a block. Paper's brush library, shared kits, profiles and persistent history are exclusive to the plugin editions.

- [Fabric API](https://modrinth.com/mod/fabric-api/versions?g=26.3)
- [Essential downloads](https://essential.gg/en/downloads)
- [Essential hosting instructions](https://essential.gg/en/wiki/start-hosting)

Open **BUILDER-GUIDE.md** for your first edit, the six planning and diagnostic commands, and a guide to command names.
