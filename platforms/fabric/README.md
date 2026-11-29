# Bayzyl for Fabric 26.3

Bayzyl adds builder commands and redstone diagnostics to Minecraft Java 26.3 singleplayer, Essential-hosted worlds and dedicated Fabric servers.

## Install

1. Use a Minecraft Java 26.3 Fabric profile with Java 25 and Fabric Loader 0.20.1 or newer. [Fabric installer](https://fabricmc.net/use/installer/)
2. Put the Bayzyl Fabric jar and Fabric API 0.167.0+26.3 in that profile’s `mods` directory. For a dedicated server, install them in the server’s `mods` directory. [Fabric API downloads](https://modrinth.com/mod/fabric-api/versions?g=26.3&l=fabric)
3. For a shared Essential world, install Essential for Fabric 26.3 in the host’s profile. Enable commands for the host and grant operator access only to invited builders who should edit the world. Open the world, then use Essential’s **Host World** and invite controls. [Essential 1.5.2 for Fabric 26.3](https://modrinth.com/mod/essential/version/zwAMiQ2J)
4. Run `/bzl fabric` to check the edition and `/bzl help` to list commands. The mod uses vanilla blocks, items and command arguments. Guests can use host-supplied commands with gamemaster permission.

## Build in a world

| Command | Behavior |
| --- | --- |
| `/wand`, `/pos1 [x y z]`, `/pos2 [x y z]`, `/measure` | Left- and right-click blocks with the wand to set corners, or enter corners directly. Measure reports inclusive size. |
| `/set <block>`, `/replace <from> <block>` | Fill a selection or replace matching block states. Minecraft supplies registry suggestions. Properties and block-entity NBT use vanilla syntax. |
| `/walls <block>`, `/outline <block>`, `/ellipsoid <block>` | Place vertical walls, all six exterior faces, or a filled ellipsoid within the selection. |
| `/sphere`, `/dome`, `/bowl`, `/cyl`, `/pyramid` | Supply a block and a positive radius or pyramid size. Cylinders accept an optional height. Prefix the command with `h` for a hollow shape, such as `/hsphere glass 3`. |
| `/copy`, `/cut`, `/paste [x y z]` | Copy or cut the selection with air and block-entity contents. Paste places its lowest corner at the given position or your feet. |
| `/undo`, `/redo` | Reverse or replay one edit in the same dimension. A conflicting block state or changed inventory prevents a replay. |
| `/redstoneaudit`, `/redstoneaudit show <n>`, `/redstoneaudit page <n>` | Inspect the selected machine. Show gives the position, evidence and likely fix, with a brief private particle marker for players. |
| `/redstoneaudit fix <n>`, `/redstoneaudit suggest [page]`, `/redstoneaudit clear` | Recheck and rotate an eligible backwards repeater between a source and a lamp. Suggestions identify places to add a lamp or review consecutive repeater delays. Clear forgets cached findings. |

Every command also works under `/bzl`. Shapes start at the command source by default. Choose `at:target`, `at:eyes`, `at:selection-center`, `at:player` or `at <x> <y> <z>` after the size and optional height. For example, `/hdome glass 4 at:target` creates a hollow glass dome on the block you are looking at.

An edit’s bounding box can contain up to 8,192 blocks. Add `confirm` or `confirm:true` at the end for areas above 1,024. Clipboard and history retain block states and contents, including sign text and inventory stacks, with a 4 MiB block-entity data limit per operation. Bulk edits place exact states using vanilla strict placement. Specify the parts of multi-block structures such as beds or copy both halves together. The redstone repair follows normal signal timing.

Each builder has eight undo steps. Selection, clipboard, audit results and history last for that player’s current connection. Commands operate in loaded chunks. The redstone scan includes a two-block border and allows 131,072 blocks including that border.

## Edition coverage

This Fabric alpha also includes Road Planner, Refit, Build Phases, Leak Test, Walk Test and Vibration Map. Type `/bayzyl help` for a first edit or `/bayzyl help find water` to search. See the [builder guide](../../docs/builder-guide.md) for commands and examples. Paper offers additional brushes, terrain generation, kits, menus, saved schematics and persistent edit history. Fabric uses one block or state per placement command. The Paper settings for weighted palettes, masks, shell thickness and previews are available in the Paper edition.

## Build and verify

From this directory, run `./gradlew build` with a Java 25 JDK. The build reads the shared redstone detector sources from the repository root and writes `build/libs/bayzyl-fabric-mc26.3-0.3.0-alpha.1.jar`.

The smoke test creates a new loopback-only world in a temporary directory. It checks block states, block-entity data, undo conflicts, shapes, and a powered lamp before and after a repeater repair. Supply a 26.3 vanilla server jar, a 26.3 Fabric server launcher, the matching Fabric API jar and the built Bayzyl jar.

```sh
python3 scripts/smoke-test.py --accept-eula \
  --fabric-launcher /path/to/fabric-server-launch.jar \
  --minecraft-server /path/to/minecraft-server-26.3.jar \
  --fabric-api /path/to/fabric-api.jar \
  --mod build/libs/bayzyl-fabric-mc26.3-0.3.0-alpha.1.jar
```

[MIT license](../../LICENSE)
