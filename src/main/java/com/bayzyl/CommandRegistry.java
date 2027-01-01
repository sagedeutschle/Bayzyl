package com.bayzyl;

import java.util.ArrayList;
import java.util.Collections;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

public final class CommandRegistry {
    private static final List<CommandSpec> TOP_LEVEL = List.of(
            new CommandSpec("set", "Fill the space between your two corners with a block or weighted mix of blocks", "/set <block|distribution> [options]"),
            new CommandSpec("replace", "Change matching blocks inside your selection to another block or mix", "/replace <from...> <block|distribution> [options]"),
            new CommandSpec("copy", "Copy a selection", "/copy [options]"),
            new CommandSpec("cut", "Cut a selection", "/cut [options]"),
            new CommandSpec("paste", "Paste a clipboard", "/paste [-aons] [rotation:<0|90|180|270>] [confirm:true]"),
            new CommandSpec("undo", "Undo the last action", "/undo [steps:<n>]"),
            new CommandSpec("redo", "Redo the last action", "/redo [steps:<n>]"),
            new CommandSpec("clearhistory", "Clear your own Bayzyl undo/redo history", "/clearhistory"),
            new CommandSpec("move", "Move a selection", "/move <distance> [direction] [-a] [confirm:true]"),
            new CommandSpec("stack", "Stack a selection", "/stack <count> [direction] [-a] [confirm:true]"),
            new CommandSpec("rotate", "Rotate a clipboard", "/rotate <0|90|180|270|left|right|back>"),
            new CommandSpec("flip", "Flip a clipboard", "/flip <x|y|z|left-right|front-back|up-down|left|right|forward|back>"),
            new CommandSpec("sphere", "Create a sphere", "/sphere <block|distribution> <radius> [mask:<blocks>] [at:<player|target|selection-center>] [confirm:true]"),
            new CommandSpec("hsphere", "Create a hollow sphere", "/hsphere <block|distribution> <radius> [mask:<blocks>] [at:<player|target|selection-center>] [confirm:true]"),
            new CommandSpec("dome", "Create a dome", "/dome <block|distribution> <radius> [mask:<blocks>] [at:<player|target|selection-center>] [confirm:true]"),
            new CommandSpec("hdome", "Create a hollow dome", "/hdome <block|distribution> <radius> [mask:<blocks>] [at:<player|target|selection-center>] [confirm:true]"),
            new CommandSpec("bowl", "Create a bowl", "/bowl <block|distribution> <radius> [mask:<blocks>] [at:<player|target|selection-center>] [confirm:true]"),
            new CommandSpec("hbowl", "Create a hollow bowl", "/hbowl <block|distribution> <radius> [mask:<blocks>] [at:<player|target|selection-center>] [confirm:true]"),
            new CommandSpec("cyl", "Create a cylinder", "/cyl <block|distribution> <radius> [height] [mask:<blocks>] [at:<player|target|selection-center>] [confirm:true]"),
            new CommandSpec("hcyl", "Create a hollow cylinder", "/hcyl <block|distribution> <radius> [height] [mask:<blocks>] [at:<player|target|selection-center>] [confirm:true]"),
            new CommandSpec("pyramid", "Create a pyramid", "/pyramid <block|distribution> <size> [mask:<blocks>] [at:<player|target|selection-center>] [confirm:true]"),
            new CommandSpec("hpyramid", "Create a hollow pyramid", "/hpyramid <block|distribution> <size> [mask:<blocks>] [at:<player|target|selection-center>] [confirm:true]"),
            new CommandSpec("brush", "Bind a repeatable edit to an item, or save and load a brush", "/brush <save|load|list|delete|sphere|hsphere|cyl|hcyl|pyramid|hpyramid|structure|naturalize|clipboard|paint|spatter|replace|blend|surface|noise|restore|vegetation|decay|gen|erase|smooth|raise|lower|flatten|floatingcleanup|foliagecleanup|liquidcleanup|snowcleanup|lightcleanup|none|info> ..."),
            new CommandSpec("brushgen", "Bind a terrain brush that creates ridges, plateaus, valleys or caves", "/brushgen <type> [subtype] [size:<n>] [intensity:<0..1>] [height:<n>] [mask:<blocks>] [adapt:on|off] [seed:<n>]"),
            new CommandSpec("mask", "Choose which existing blocks the brush on your held item can change", "/mask <blocks|none>"),
            new CommandSpec("gmask", "Choose which existing blocks your edits can change, or switch the filter off", "/gmask [blocks|none|status]"),
            new CommandSpec("material", "Choose the block or weighted mix placed by your held brush", "/material <block|distribution>"),
            new CommandSpec("size", "Change the size (and optionally height) of the brush bound to your held item", "/size <radius> [height]"),
            new CommandSpec("density", "Change the scatter density of the paint or pattern brush bound to your held item", "/density <0.0-1.0>"),
            new CommandSpec("none", "Remove the brush from the item you are holding", "/none"),
            new CommandSpec("generate", "Generate an arbitrary formula-driven shape in a selection", "/generate <block> <expression> [mode:normalized|raw|center|origin] [hollow:true] [confirm:true]"),
            new CommandSpec("generatebiome", "Generate a biome fill, primitive shape, or formula-driven biome edit in a selection", "/generatebiome <biome> [sphere|cyl|pyramid|dome|bowl|expr <expression>] [mode:normalized|raw|center|origin] [hollow:true] [preview:true] [confirm:true]"),
            new CommandSpec("forestgen", "Generate a forest around a placement anchor", "/forestgen [size] [type] [density] [at:<player|target|selection-center>] [confirm:true]"),
            new CommandSpec("genfeature", "Place a vanilla configured feature at an anchor", "/genfeature <feature_id> [at:<player|target|center|selection-center>] [confirm:true]"),
            new CommandSpec("genstructure", "Place a vanilla structure at an anchor. Defaults to at:target.", "/genstructure <structure_id> [at:<player|target|center|selection-center>] [confirm:true]"),
            new CommandSpec("regen", "Generate the last structure again at the same location", "/regen"),
            new CommandSpec("pumpkins", "Generate pumpkin patches around a placement anchor", "/pumpkins [size] [at:<player|target|selection-center>] [confirm:true]"),
            new CommandSpec("biomeinfo", "Inspect biome composition inside a selection", "/biomeinfo"),
            new CommandSpec("measure", "Show dimensions and totals for the current selection", "/measure"),
            new CommandSpec("ruler", "Measure distance to the block you are looking at", "/ruler"),
            new CommandSpec("whereami", "Show your exact position and context", "/whereami"),
            new CommandSpec("surface", "Teleport to a safe surface above your current position", "/surface"),
            new CommandSpec("naturalize", "Replace surface layers in the selection with natural terrain", "/naturalize [depth:<n>] [bedrock:on|off] [confirm:true]"),
            new CommandSpec("schematic", "Save a build to a file, load it into your clipboard or change its orientation", "/schematic <save|load|orient|list> [args]"),
            new CommandSpec("ascend", "Teleport to the next safe floor above", "/ascend"),
            new CommandSpec("descend", "Teleport to the nearest safe floor below", "/descend"),
            new CommandSpec("align", "Snap your facing to a cardinal direction", "/align [north|south|east|west]"),
            new CommandSpec("ceil", "Measure the free space between you and the ceiling", "/ceil"),
            new CommandSpec("centerme", "Center yourself on the current block", "/centerme"),
            new CommandSpec("ghosthand", "Pass interactions through containers and buttons while building", "/ghosthand"),
            new CommandSpec("profile", "Save and reload your own builder settings", "/profile <save|update|load|inspect|list|delete|rename|duplicate>"),
            new CommandSpec("kit", "Load or manage a named set of building items shared with other builders", "/kit <name|list|menu|load|inspect|delete|rename|duplicate|update|restoredefaults|confirm|note|theme|icon|alias>"),
            new CommandSpec("brushmenu", "Open the in-game brush menu", "/brushmenu"),
            new CommandSpec("kitmake", "Save your hotbar or inventory as a named kit that other builders can load", "/kitmake <hotbar|inventory> <name> [overwrite:true]"),
            new CommandSpec("kitlist", "Paginated shared builder kit browser", "/kitlist [page]"),
            new CommandSpec("kithelp", "Shared builder kit help", "/kithelp [topic]"),
            new CommandSpec("kitupdate", "Update a shared builder kit from your current loadout", "/kitupdate <name>"),
            new CommandSpec("kitconfirm", "Confirm a pending shared builder kit update", "/kitconfirm"),
            new CommandSpec("memreset", "Clear clipboard/history/trail state and reclaim Bayzyl edit memory", "/memreset [global]"),
            new CommandSpec("clearclipboard", "Clear your current Bayzyl clipboard only", "/clearclipboard"),
            new CommandSpec("clipboardinfo", "Show the size and origin of the build you last copied or cut", "/clipboardinfo"),
            new CommandSpec("trailclear", "Clear your recent edit trail", "/trailclear"),
            new CommandSpec("selcorners", "Show the current selection corners", "/selcorners"),
            new CommandSpec("selswap", "Exchange the first and second corners of your selection", "/selswap"),
            new CommandSpec("selsave", "Save the current selection server-side", "/selsave <name>"),
            new CommandSpec("selload", "Load a saved selection", "/selload <name>"),
            new CommandSpec("selcenter", "Highlight the center of the current selection", "/selcenter"),
            new CommandSpec("pos1", "Mark the first corner at your feet, at a target or at coordinates", "/pos1 [x y z|at:player|at:target|at:selection-center]"),
            new CommandSpec("pos2", "Mark the opposite corner at your feet, at a target or at coordinates", "/pos2 [x y z|at:player|at:target|at:selection-center]"),
            new CommandSpec("jail", "Confine a player until they are released with /liberate", "/jail <player>"),
            new CommandSpec("liberate", "Release a jailed player", "/liberate <player>"),
            new CommandSpec("bubu", "Broadcast a random pink catchphrase to everyone on the server", "/bubu"),
            new CommandSpec("lol", "Broadcast “haha” to everyone on the server", "/lol"),
            new CommandSpec("susu", "Spawn a calico cat named Susu", "/susu"),
            new CommandSpec("artie", "Spawn a tuxedo cat named Artie", "/artie"),
            new CommandSpec("walls", "Create walls around a selection", "/walls <block|distribution> [options]"),
            new CommandSpec("overlay", "Overlay blocks on top of a selection", "/overlay <block> [options]"),
            new CommandSpec("smooth", "Smooth a terrain selection", "/smooth [options]"),
            new CommandSpec("palette", "Count the materials in a selection or swap a material", "/palette <analyze|swap>"),
            new CommandSpec("select", "Select a cube or change how the selection outline appears", "/select <cube|outline|viz> ..."),
            new CommandSpec("expand", "Expand a selection", "/expand <amount|all amount> [direction|dir:<direction>]"),
            new CommandSpec("contract", "Contract a selection", "/contract <amount|all amount> [direction|dir:<direction>]"),
            new CommandSpec("unstick", "Move yourself to the nearest safe open space", "/unstick [auto <on|off|status>]"),
            new CommandSpec("thru", "Teleport through the wall you are looking at", "/thru"),
            new CommandSpec("tabmenu", "Choose which Bayzyl panels appear in the in-game player list", "/tabmenu <all|module|status> [on|off|status]"),
            new CommandSpec("wand", "Get the selection wand", "/wand"),
            new CommandSpec("eraser", "Get the eraser tool", "/eraser"),
            new CommandSpec("nightvision", "Toggle night vision", "/nightvision [on|off|toggle]"),
            new CommandSpec("particlevisualtoggle", "Show or hide the particles outlining your selection", "/particlevisualtoggle"),
            new CommandSpec("oops", "Undo your latest Bayzyl action with a broadcast", "/oops [steps:<n>]"),
            new CommandSpec("cleanup", "Remove floating blocks, foliage, liquid, snow or spare lights from the selection", "/cleanup <floatingcleanup|foliagecleanup|liquidcleanup|snowcleanup|lightcleanup|brush>"),
            new CommandSpec("detailbrush", "Preset detail brushes (flame, cloud, lightning, vine, bark)", "/detailbrush <tool|set|info|presets|save|load|code|getcode|variants|delete|mode|none> ..."),
            new CommandSpec("resume", "Resume interrupted command after server restart", "/resume"),
            new CommandSpec("roadplan", "Preview a road between two marked endpoints, including slopes, cuts and retaining walls", "/roadplan [preview [width:<blocks>] [slope:<run>] [radius:<blocks>] [cut:<blocks>] [fill:<blocks>] [wallheight:<blocks>] [surface:<block>] [retaining:<block>]|apply|cancel]"),
            new CommandSpec("refit", "Preview changing a material family across a build, including stairs, slabs and fittings", "/refit [preview <from> <to>|skipped [page]|apply|cancel]"),
            new CommandSpec("buildphases", "Group a build by placement order and list the materials each phase needs", "/buildphases [list|materials|show|outline|issues|clear|help]"),
            new CommandSpec("leaktest", "Trace where water could escape after you remove a plug", "/leaktest [x y z]"),
            new CommandSpec("walktest", "Check a walking route for a player or mob and locate doors, steps or gaps that block the way", "/walktest [villager|baby_villager|player|iron_golem] [x1 y1 z1 x2 y2 z2]"),
            new CommandSpec("vibrationmap", "Trace a sound-producing game event to sculk sensors and test wool shielding", "/vibrationmap [event] [x y z] [wool|wool_slab|wool_stairs x y z]"),
            new CommandSpec("redstoneaudit", "Find wiring faults, repair a numbered result, or suggest circuit improvements", "/redstoneaudit [clear|show <n>|page <n>|fix <n>|suggest [page]]"),
            new CommandSpec("agitate", "Restart water and lava flow in the selection", "/agitate"),
            new CommandSpec("accent", "Set, reset, or inspect the Bayzyl menu accent color", "/accent <color|reset|status|#RRGGBB>"),
            new CommandSpec("authority", "Choose which plugin handles a command name shared by multiple plugins", "/authority <status|claim|giveup>"),
            new CommandSpec("tool", "Bind a terrain brush to your held item to smooth, raise, lower or flatten blocks", "/tool <smooth|raise|lower|flatten> <radius> [power] [bedrock:on|off]"),
            new CommandSpec("floatingcleanup", "Remove orphan floating blocks in the current selection", "/floatingcleanup [confirm:true]"),
            new CommandSpec("foliagecleanup", "Remove leaves and grass in the current selection", "/foliagecleanup [confirm:true]"),
            new CommandSpec("liquidcleanup", "Remove water and lava in the current selection", "/liquidcleanup [confirm:true]"),
            new CommandSpec("snowcleanup", "Remove snow layers in the current selection", "/snowcleanup [confirm:true]"),
            new CommandSpec("lightcleanup", "Remove redundant light-source blocks in the current selection", "/lightcleanup [confirm:true]"),
            new CommandSpec("wetoggle", "Enable or disable the WorldEdit plugin at runtime (testing aid)", "/wetoggle [on|off|toggle|status]")
    );

    private static final List<CommandSpec> BZL_SUBCOMMANDS = List.of(
            new CommandSpec("help", "Find a command by name or by what it does", "/bzl help [topic]"),
            new CommandSpec("selectionparticles", "Selection particle settings", "/bzl selectionparticles <subcommand>"),
            new CommandSpec("env", "Inspect or change server and environmental settings", "/bzl env <subcommand>"),
            new CommandSpec("nudge", "Selection nudge settings", "/bzl nudge <subcommand>"),
            new CommandSpec("authority", "Choose which plugin handles a command name shared by multiple plugins", "/bzl authority <status|claim|giveup>"),
            new CommandSpec("stacklook", "Stack direction defaults", "/bzl stacklook <on|off|status>"),
            new CommandSpec("stackautomove", "Stack auto-move to end setting", "/bzl stackautomove <on|off|status|toggle>"),
            new CommandSpec("ramalert", "RAM alert controls", "/bzl ramalert <subcommand>"),
            new CommandSpec("tabmenu", "Choose which Bayzyl panels appear in the in-game player list", "/bzl tabmenu <all|module|status> [on|off|status]"),
            new CommandSpec("profile", "Save and reload your own builder settings", "/bzl profile <save|update|load|inspect|list|delete|rename|duplicate>"),
            new CommandSpec("kit", "Load or manage a named set of building items shared with other builders", "/bzl kit <name|list|menu|load|inspect|delete|rename|duplicate|update|restoredefaults|confirm|note|theme|icon|alias>"),
            new CommandSpec("kitmake", "Save your hotbar or inventory as a named kit that other builders can load", "/bzl kitmake <hotbar|inventory> <name> [overwrite:true]"),
            new CommandSpec("kitupdate", "Update a shared builder kit", "/bzl kitupdate <name>"),
            new CommandSpec("kitconfirm", "Confirm a pending shared builder kit update", "/bzl kitconfirm"),
            new CommandSpec("tool", "Bind a terrain brush to your held item to smooth, raise, lower or flatten blocks", "/bzl tool <subcommand>"),
            new CommandSpec("brush", "Bind a repeatable edit to an item, or save and load a brush", "/bzl brush <shape|clipboard|paint|erase|terrain|structure|cleanup> ..."),
            new CommandSpec("palette", "Count the materials in a selection or swap a material", "/bzl palette <analyze|swap>"),
            new CommandSpec("naturalize", "Replace surface layers in the selection with natural terrain", "/bzl naturalize [depth:<n>] [bedrock:on|off] [confirm:true]"),
            new CommandSpec("cleanup", "Remove floating blocks, foliage, liquid, snow or spare lights from the selection", "/bzl cleanup <floatingcleanup|foliagecleanup|liquidcleanup|snowcleanup|lightcleanup|brush>"),
            new CommandSpec("unstick", "Movement unstuck controls", "/bzl unstick [auto <on|off|status>]"),
            new CommandSpec("audit", "Redstone audit of the selected machine", "/bzl audit [clear|show <n>|page <n>|fix <n>|suggest [page]]"),
            new CommandSpec("test", "Check that Bayzyl can receive and answer a command", "/bzl test")
    );

    private static final List<CommandSpec> ALL_COMMANDS = collectCommands();

    private CommandRegistry() {
    }

    public static List<CommandSpec> getAllCommands() {
        return ALL_COMMANDS;
    }

    private static List<CommandSpec> collectCommands() {
        // Deduped by command name. Earlier entries win on conflict so the prefix list's
        // metadata is preserved when the same name also appears in TOP_LEVEL.
        Map<String, CommandSpec> byName = new LinkedHashMap<>();
        for (CommandSpec spec : List.of(
                new CommandSpec("bzl", "Open the Bayzyl building guide", "/bzl"),
                new CommandSpec("bzlhelp", "Look up a command, search by task or open a help page", "/bzlhelp [topic]"),
                new CommandSpec("kithelp", "Shared builder kit help", "/kithelp [topic]"),
                new CommandSpec("kitlist", "Paginated shared builder kit browser", "/kitlist [page]"),
                new CommandSpec("kitupdate", "Update a shared builder kit", "/kitupdate <name>"),
                new CommandSpec("kitconfirm", "Confirm a pending shared builder kit update", "/kitconfirm"),
                new CommandSpec("bzltoggle", "Inspect or change administrator mode, memory alerts or command ownership", "/bzltoggle <admin|ramalert|authority>"),
                new CommandSpec("ramalert", "Bayzyl RAM alert controls", "/ramalert <on|off|status|help> [threshold:<percent>] [interval:<seconds>] [cooldown:<seconds>]"),
                new CommandSpec("step", "Move the player forward immediately", "/step [blocks]"),
                new CommandSpec("nudge", "Bayzyl nudge settings", "/nudge <status|invert|step|vertical|reset>"))) {
            byName.put(spec.name(), spec);
        }
        for (CommandSpec spec : TOP_LEVEL) {
            byName.putIfAbsent(spec.name(), spec);
        }
        return Collections.unmodifiableList(new ArrayList<>(byName.values()));
    }

    public static List<CommandSpec> getTopLevel() {
        return TOP_LEVEL;
    }

    public static List<CommandSpec> getBzlSubcommands() {
        return BZL_SUBCOMMANDS;
    }
}
