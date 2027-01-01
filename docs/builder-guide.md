# Building with Bayzyl

## Your first edit

1. Stand at one corner of a small area and type `/bayzyl corner1`. Move to the diagonally opposite corner and type `/bayzyl corner2`. To mark a block by coordinates, use a command such as `/bayzyl corner1 10 64 20`.
2. If you prefer to mark blocks from a distance, get `/bayzyl wand`, left-click the first block and right-click the opposite block. Type `/bayzyl measure`. The **selection** is the box between the corners, including both corner blocks.
3. Try `/bayzyl set poplar_planks`. Type `/bayzyl undo` to restore the previous blocks. On Paper and Bukkit, your server administrator controls editing permissions. On Fabric, enable commands and use an operator account.

Type `/bayzyl help find water` to find commands by task or `/bayzyl help refit` to see how one command works. Press Tab after `/bayzyl ` for commands in your edition. The full name also works when another plugin uses the same shortcut. `/bzl` is the short form of `/bayzyl`.

## Six ways to check a build

| Tool | Try it | What to look for |
| --- | --- | --- |
| **Road Planner** | Mark the two **surface** endpoints. Run `/roadplanner preview width:5 slope:4`. | White markers show the surface, red marks cuts, green marks fill and amber marks retaining walls. A slope of 4 permits one block of rise per four horizontal blocks. Try `radius:3` to set the bend radius. Type `/roadplanner apply` to build the preview, `/roadplanner cancel` to discard it, or `/undo` after applying. |
| **Refit** | Select the whole build and run `/refit preview oak poplar`. | Matching stairs keep their facing and shape. Use `/refit skipped 1` to inspect pieces that could not be converted, then `/refit apply` or `/refit cancel`. Select both halves of doors and beds together. |
| **Build Phases** | Select the original build. Run `/buildphases list`, then `/buildphases materials 1`. | Each phase lists items you can place after its supports. `/buildphases outline 1 at 30 64 20` projects the first phase at a new minimum corner for 20 seconds. `/buildphases issues` lists manual steps. |
| **Leak Test** | Select the plug, nearby water and the room you want to protect. Look at the plug and run `/leaktest`, or give its coordinates, such as `/leaktest 10 64 20`. | Follow the marked potential escape route. An edge result tells you where to extend the selection. This is a static water preview. The plug stays in the world. |
| **Walk Test** | Include the floor, obstacles and headroom. Run `/walktest villager` or give two feet positions, as in `/walktest villager 10 65 20 18 65 20`. | See a ground route or the closest reachable point and obstruction. Try `baby_villager`, `player` or `iron_golem` to compare clearance. The result describes ground movement and body clearance. |
| **Vibration Map** | Include the sensor, stand at the source and run `/vibrationmap step`. To preview a barrier, try `/vibrationmap step 10 65 20 wool 14 65 20`. | Compare which sensors hear the event. Full wool can block the path. Wool stairs and slabs can dampen an event at its source. Press Tab to see supported events. |

Road Planner searches the loaded terrain for a direct route and candidate switchbacks. The first and last corners set the direction. Preview again if the land or selection changes. Both Road Planner and Refit previews expire after five minutes.

## Reading command syntax

- In help, `<block>` means “supply a block,” `[height]` means the height is optional, and `|` separates choices. Leave those punctuation marks out when typing.
- Use in-game block IDs such as `poplar_planks`. The full form `minecraft:poplar_planks` works too. Coordinates are written as three numbers separated by spaces.
- A named option stays together. In `width:5`, type the colon and leave out spaces. For large edits, follow the confirmation text printed by your edition.
- **Clipboard** means the build saved by `/copy` or `/cut`. **History** is the list that `/undo` and `/redo` use.
- On Paper and Bukkit, a **brush** binds an edit to a held item. `/brushfilter` limits which existing blocks that brush can change. `/editfilter` applies a filter across your edits. A **distribution** is a weighted mix, for example `/set 70%stone,30%cobblestone`.
- A **kit** is a named set of building items people can share. A **profile** saves a builder's settings. A **schematic** stores a build in a file. Loading or saving schematic files requires WorldEdit on the plugin editions.

## Names you can type

| Action | Readable command | Existing shortcut |
| --- | --- | --- |
| Mark selection corners | `/corner1`, `/corner2` | `/pos1`, `/pos2` |
| Make a cylinder | `/cylinder`, `/hollowcylinder` | `/cyl`, `/hcyl` |
| Make a hollow sphere, dome, bowl or pyramid | `/hollowsphere`, `/hollowdome`, `/hollowbowl`, `/hollowpyramid` | `/hsphere`, `/hdome`, `/hbowl`, `/hpyramid` |
| Plan a road | `/roadplanner` | `/roadplan` |
| Inspect or exchange corners on Paper or Bukkit | `/showcorners`, `/swapcorners` | `/selcorners`, `/selswap` |
| Save or load a selection on Paper or Bukkit | `/saveselection`, `/loadselection` | `/selsave`, `/selload` |
| Toggle the selection outline on Paper or Bukkit | `/selectionoutline` | `/particlevisualtoggle` |
| Restart water or lava flow on Paper or Bukkit | `/refreshfluids` | `/agitate` |
| Summon the named cats on Paper or Bukkit | `/spawncalico` spawns Susu. `/spawntuxedocat` spawns Artie. | `/susu`, `/artie` |

Paper, Spigot and CraftBukkit run the plugin command set. Fabric provides selection, basic edits, shapes, clipboard, undo, Redstone Audit and the six tools above. For an Essential-hosted Fabric world, install the Fabric edition in the host's game instance. Type `/bayzyl help <command>` for your edition's syntax.
