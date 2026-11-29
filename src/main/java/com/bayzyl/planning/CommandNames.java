package com.bayzyl.planning;

import java.util.List;
import java.util.Map;

/** Player-facing spellings shared by the plugin and mod command trees. */
public final class CommandNames {
    public static final Map<String, String> ALIASES =
            Map.ofEntries(
                    Map.entry("corner1", "pos1"),
                    Map.entry("corner2", "pos2"),
                    Map.entry("cylinder", "cyl"),
                    Map.entry("hollowcylinder", "hcyl"),
                    Map.entry("hollowsphere", "hsphere"),
                    Map.entry("hollowdome", "hdome"),
                    Map.entry("hollowbowl", "hbowl"),
                    Map.entry("hollowpyramid", "hpyramid"),
                    Map.entry("brushfilter", "mask"),
                    Map.entry("editfilter", "gmask"),
                    Map.entry("removebrush", "none"),
                    Map.entry("selectionoutline", "particlevisualtoggle"),
                    Map.entry("showcorners", "selcorners"),
                    Map.entry("swapcorners", "selswap"),
                    Map.entry("saveselection", "selsave"),
                    Map.entry("loadselection", "selload"),
                    Map.entry("refreshfluids", "agitate"),
                    Map.entry("throughwall", "thru"),
                    Map.entry("spawncalico", "susu"),
                    Map.entry("spawntuxedocat", "artie"),
                    Map.entry("catchphrase", "bubu"),
                    Map.entry("laugh", "lol"),
                    Map.entry("roadplanner", "roadplan"));

    public static final List<String> FIRST_EDIT =
            List.of(
                    "Stand at one corner of a small area and type /bayzyl corner1.",
                    "Stand at the opposite corner and type /bayzyl corner2. Check the size with"
                        + " /bayzyl measure.",
                    "Fill that area with /bayzyl set stone. Reverse the edit with /bayzyl undo.",
                    "Plan a build: /roadplanner, /refit, /buildphases. Test a build: /leaktest,"
                        + " /walktest, /vibrationmap.",
                    "Find a command with /bayzyl help find water. See its syntax with /bayzyl help"
                        + " <command>.");

    public static final Map<String, String> EXAMPLES =
            Map.ofEntries(
                    Map.entry("roadplan", "/roadplanner preview width:5 slope:4"),
                    Map.entry("refit", "/refit preview oak poplar"),
                    Map.entry("buildphases", "/buildphases materials all"),
                    Map.entry("leaktest", "/leaktest"),
                    Map.entry("walktest", "/walktest villager"),
                    Map.entry("vibrationmap", "/vibrationmap step"),
                    Map.entry("redstoneaudit", "/redstoneaudit suggest"),
                    Map.entry("set", "/bayzyl set poplar_planks"),
                    Map.entry("replace", "/bayzyl replace cobblestone stone_bricks"),
                    Map.entry("cyl", "/bayzyl cylinder glass 3 5"),
                    Map.entry("hcyl", "/bayzyl hollowcylinder glass 3 5"),
                    Map.entry("hsphere", "/bayzyl hollowsphere glass 4"));

    public static String display(String canonical) {
        return ALIASES.entrySet().stream()
                .filter(entry -> entry.getValue().equals(canonical))
                .map(Map.Entry::getKey)
                .findFirst()
                .orElse(canonical);
    }

    public static boolean matches(String query, String name, String description, String usage) {
        String words =
                (name + " " + display(name) + " " + description + " " + usage)
                        .toLowerCase(java.util.Locale.ROOT);
        for (String term : query.trim().toLowerCase(java.util.Locale.ROOT).split("\\s+")) {
            if (!words.contains(term)) return false;
        }
        return true;
    }

    private CommandNames() {}
}
