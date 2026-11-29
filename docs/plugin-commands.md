# Paper, Spigot and CraftBukkit command index

Type `/bayzyl help` for your first edit or `/bayzyl help find water` to search by task. All 116 commands are listed below. Existing names and aliases also work after `/bayzyl`. For example, type `/bayzyl hollowcylinder glass 3 5`.

Angle brackets mark required values. Square brackets mark optional values. A vertical bar separates choices. For commands with `[options]` or `...`, use command-specific help and press Tab at the next argument.

## Getting started and selections

- `/bzl` — Open the Bayzyl building guide. Also `/bayzyl`.
- `/bzlhelp [topic]` — Look up a command, search by task or open a help page. Also `/bayzylhelp`, `/bzyzylhelp`.
- `/wand` — Get the selection wand.
- `/pos1 [x y z|at:player|at:target|at:selection-center]` — Mark the first corner at your feet, at a target or at coordinates. Also `/corner1`.
- `/pos2 [x y z|at:player|at:target|at:selection-center]` — Mark the opposite corner at your feet, at a target or at coordinates. Also `/corner2`.
- `/select <cube|outline|viz> ...` — Select a cube or change how the selection outline appears.
- `/selcorners` — Show the current selection corners. Also `/showcorners`.
- `/selswap` — Exchange the first and second corners of your selection. Also `/swapcorners`.
- `/selsave <name>` — Save the current selection server-side. Also `/saveselection`.
- `/selload <name>` — Load a saved selection. Also `/loadselection`.
- `/selcenter` — Highlight the center of the current selection.
- `/measure` — Show dimensions and totals for the current selection.
- `/ruler` — Measure distance to the block you are looking at.
- `/expand <amount|all amount> [direction|dir:<direction>]` — Expand a selection.
- `/contract <amount|all amount> [direction|dir:<direction>]` — Contract a selection.
- `/particlevisualtoggle` — Show or hide the particles outlining your selection. Also `/pvt`, `/selectionoutline`.

## Planners and diagnostics

- `/roadplan [preview [width:<blocks>] [slope:<run>] [radius:<blocks>] [cut:<blocks>] [fill:<blocks>] [wallheight:<blocks>] [surface:<block>] [retaining:<block>]|apply|cancel]` — Preview a road between two marked endpoints, including slopes, cuts and retaining walls. Also `/roadplanner`.
- `/refit [preview <from> <to>|skipped [page]|apply|cancel]` — Preview changing a material family across a build, including stairs, slabs and fittings.
- `/buildphases [list|materials|show|outline|issues|clear|help]` — Group a build by placement order and list the materials each phase needs.
- `/leaktest [x y z]` — Trace where water could escape after you remove a plug.
- `/walktest [villager|baby_villager|player|iron_golem] [x1 y1 z1 x2 y2 z2]` — Check a walking route for a player or mob and locate doors, steps or gaps that block the way.
- `/vibrationmap [event] [x y z] [wool|wool_slab|wool_stairs x y z]` — Trace a sound-producing game event to sculk sensors and test wool shielding.
- `/redstoneaudit [clear|show <n>|page <n>|fix <n>|suggest [page]]` — Find wiring faults, repair a numbered result, or suggest circuit improvements.

## Editing and clipboard

- `/set <block|distribution> [options]` — Fill the space between your two corners with a block or weighted mix of blocks.
- `/replace <from...> <block|distribution> [options]` — Change matching blocks inside your selection to another block or mix.
- `/copy [options]` — Copy a selection.
- `/cut [options]` — Cut a selection.
- `/paste [-aons] [rotation:<0|90|180|270>] [confirm:true]` — Paste a clipboard.
- `/undo [steps:<n>]` — Undo the last action.
- `/redo [steps:<n>]` — Redo the last action.
- `/clearhistory` — Clear your own Bayzyl undo/redo history. Also `/historyclear`.
- `/move <distance> [direction] [-a] [confirm:true]` — Move a selection.
- `/stack <count> [direction] [-a] [confirm:true]` — Stack a selection.
- `/rotate <0|90|180|270|left|right|back>` — Rotate a clipboard.
- `/flip <x|y|z|left-right|front-back|up-down|left|right|forward|back>` — Flip a clipboard.
- `/clearclipboard` — Clear your current Bayzyl clipboard only.
- `/clipboardinfo` — Show the size and origin of the build you last copied or cut.
- `/trailclear` — Clear your recent edit trail.
- `/walls <block|distribution> [options]` — Create walls around a selection.
- `/overlay <block> [options]` — Overlay blocks on top of a selection.
- `/smooth [options]` — Smooth a terrain selection.
- `/naturalize [depth:<n>] [bedrock:on|off] [confirm:true]` — Replace surface layers in the selection with natural terrain.
- `/palette <analyze|swap>` — Count the materials in a selection or swap a material.
- `/schematic <save|load|orient|list> [args]` — Save a build to a file, load it into your clipboard or change its orientation. Also `/schem`.
- `/resume` — Resume interrupted command after server restart.
- `/oops [steps:<n>]` — Undo your latest Bayzyl action with a broadcast.

## Shapes and world generation

- `/sphere <block|distribution> <radius> [mask:<blocks>] [at:<player|target|selection-center>] [confirm:true]` — Create a sphere.
- `/hsphere <block|distribution> <radius> [mask:<blocks>] [at:<player|target|selection-center>] [confirm:true]` — Create a hollow sphere. Also `/hollowsphere`.
- `/dome <block|distribution> <radius> [mask:<blocks>] [at:<player|target|selection-center>] [confirm:true]` — Create a dome.
- `/hdome <block|distribution> <radius> [mask:<blocks>] [at:<player|target|selection-center>] [confirm:true]` — Create a hollow dome. Also `/hollowdome`.
- `/bowl <block|distribution> <radius> [mask:<blocks>] [at:<player|target|selection-center>] [confirm:true]` — Create a bowl.
- `/hbowl <block|distribution> <radius> [mask:<blocks>] [at:<player|target|selection-center>] [confirm:true]` — Create a hollow bowl. Also `/hollowbowl`.
- `/cyl <block|distribution> <radius> [height] [mask:<blocks>] [at:<player|target|selection-center>] [confirm:true]` — Create a cylinder. Also `/cylinder`.
- `/hcyl <block|distribution> <radius> [height] [mask:<blocks>] [at:<player|target|selection-center>] [confirm:true]` — Create a hollow cylinder. Also `/hollowcylinder`.
- `/pyramid <block|distribution> <size> [mask:<blocks>] [at:<player|target|selection-center>] [confirm:true]` — Create a pyramid.
- `/hpyramid <block|distribution> <size> [mask:<blocks>] [at:<player|target|selection-center>] [confirm:true]` — Create a hollow pyramid. Also `/hollowpyramid`.
- `/generate <block> <expression> [mode:normalized|raw|center|origin] [hollow:true] [confirm:true]` — Generate an arbitrary formula-driven shape in a selection. Also `/g`, `/gen`.
- `/generatebiome <biome> [sphere|cyl|pyramid|dome|bowl|expr <expression>] [mode:normalized|raw|center|origin] [hollow:true] [preview:true] [confirm:true]` — Generate a biome fill, primitive shape, or formula-driven biome edit in a selection. Also `/genbiome`, `/gbiome`.
- `/forestgen [size] [type] [density] [at:<player|target|selection-center>] [confirm:true]` — Generate a forest around a placement anchor.
- `/genfeature <feature_id> [at:<player|target|center|selection-center>] [confirm:true]` — Place a vanilla configured feature at an anchor.
- `/genstructure <structure_id> [at:<player|target|center|selection-center>] [confirm:true]` — Place a vanilla structure at an anchor.
- `/regen` — Generate the last structure again at the same location.
- `/pumpkins [size] [at:<player|target|selection-center>] [confirm:true]` — Generate pumpkin patches around a placement anchor.
- `/biomeinfo` — Show biome composition for the current selection.

## Brushes and cleanup

- `/brush <save|load|list|delete|sphere|hsphere|cyl|hcyl|pyramid|hpyramid|structure|naturalize|clipboard|paint|spatter|replace|blend|surface|noise|restore|vegetation|decay|gen|erase|smooth|raise|lower|flatten|floatingcleanup|foliagecleanup|liquidcleanup|snowcleanup|lightcleanup|none|info> ...` — Bind a repeatable edit to an item, or save and load a brush.
- `/brushgen <type> [subtype] [size:<n>] [intensity:<0..1>] [height:<n>] [mask:<blocks>] [adapt:on|off] [seed:<n>]` — Bind a terrain brush that creates ridges, plateaus, valleys or caves. Also `/genbrush`.
- `/mask <blocks|none>` — Choose which existing blocks the brush on your held item can change. Also `/brushfilter`.
- `/gmask [blocks|none|status]` — Choose which existing blocks your edits can change, or switch the filter off. Also `/editfilter`.
- `/material <block|distribution>` — Choose the block or weighted mix placed by your held brush. Also `/mat`.
- `/size <radius> [height]` — Change the size (and optionally height) of the brush bound to your held item.
- `/density <0.0-1.0>` — Change the scatter density of the paint or pattern brush bound to your held item.
- `/none` — Remove the brush from the item you are holding. Also `/removebrush`.
- `/tool <smooth|raise|lower|flatten> <radius> [power] [bedrock:on|off]` — Bind a terrain brush to your held item to smooth, raise, lower or flatten blocks. Also `/bzltool`.
- `/eraser` — Get the eraser tool.
- `/detailbrush <tool|set|info|presets|save|load|code|getcode|variants|delete|mode|none> ...` — Preset detail brushes (flame, cloud, lightning, vine, bark). Also `/db`.
- `/brushmenu` — Open the in-game brush menu. Also `/bm`.
- `/cleanup <floatingcleanup|foliagecleanup|liquidcleanup|snowcleanup|lightcleanup|brush>` — Remove floating blocks, foliage, liquid, snow or spare lights from the selection.
- `/floatingcleanup [confirm:true]` — Remove orphan floating blocks in the current selection.
- `/foliagecleanup [confirm:true]` — Remove leaves and grass in the current selection.
- `/liquidcleanup [confirm:true]` — Remove water and lava in the current selection.
- `/snowcleanup [confirm:true]` — Remove snow layers in the current selection.
- `/lightcleanup [confirm:true]` — Remove redundant light-source blocks in the current selection.
- `/agitate` — Restart water and lava flow in the selection. Also `/refreshfluids`.

## Movement and builder settings

- `/step [blocks]` — Move the player forward immediately.
- `/nudge <status|invert|step|vertical|reset>` — Bayzyl nudge settings.
- `/whereami` — Show your exact position and context.
- `/surface` — Teleport to a safe surface above your current position.
- `/ascend` — Teleport to the next safe floor above.
- `/descend` — Teleport to the nearest safe floor below.
- `/align [north|south|east|west]` — Snap your facing to a cardinal direction.
- `/ceil` — Measure the free space between you and the ceiling.
- `/centerme` — Center yourself on the current block.
- `/ghosthand` — Pass interactions through containers and buttons while building. Also `/gh`.
- `/thru` — Teleport through the wall you are looking at. Also `/throughwall`.
- `/unstick [auto <on|off|status>]` — Move yourself to the nearest safe open space.
- `/nightvision [on|off|toggle]` — Toggle night vision.
- `/tabmenu <all|module|status> [on|off|status]` — Choose which Bayzyl panels appear in the in-game player list.
- `/accent <color|reset|status|#RRGGBB>` — Set, reset, or inspect the Bayzyl menu accent color. Also `/bzlaccent`.

## Kits and profiles

- `/profile <save|update|load|inspect|list|delete|rename|duplicate>` — Save and reload your own builder settings.
- `/kit <name|list|menu|load|inspect|delete|rename|duplicate|update|restoredefaults|confirm|note|theme|icon|alias>` — Load or manage a named set of building items shared with other builders.
- `/kitmake <hotbar|inventory> <name> [overwrite:true]` — Save your hotbar or inventory as a named kit that other builders can load.
- `/kitlist [page]` — Paginated shared Bayzyl kit browser.
- `/kithelp [topic]` — Bayzyl kit help shortcut.
- `/kitupdate <name>` — Update a shared Bayzyl builder kit from your current loadout.
- `/kitconfirm` — Confirm a pending shared Bayzyl kit update.

## Server controls and social commands

- `/bzltoggle <admin|ramalert|authority>` — Inspect or change administrator mode, memory alerts or command ownership.
- `/ramalert <on|off|status|help> [threshold:<percent>] [interval:<seconds>] [cooldown:<seconds>]` — Bayzyl RAM alert controls.
- `/memreset [global]` — Clear clipboard/history/trail state and reclaim Bayzyl edit memory.
- `/authority <status|claim|giveup>` — Choose which plugin handles a command name shared by multiple plugins. Also `/bzlauthority`, `/commandauthority`.
- `/wetoggle [on|off|toggle|status]` — Enable or disable the WorldEdit plugin at runtime (testing aid).
- `/jail <player>` — Confine a player until they are released with /liberate.
- `/liberate <player>` — Release a jailed player.
- `/bubu` — Broadcast a random pink catchphrase to everyone on the server. Also `/catchphrase`.
- `/lol` — Broadcast “haha” to everyone on the server. Also `/laugh`.
- `/susu` — Spawn a calico cat named Susu. Also `/spawncalico`.
- `/artie` — Spawn a tuxedo cat named Artie. Also `/spawntuxedocat`.
