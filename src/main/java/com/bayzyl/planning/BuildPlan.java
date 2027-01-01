package com.bayzyl.planning;

import java.util.*;

/** An immutable preview. Platform adapters translate complete, namespaced vanilla state strings. */
public record BuildPlan(
        List<Edit> edits,
        List<String> skipped,
        String summary,
        Map<Column, Integer> terrain,
        Map<Pos, String> unchanged) {
    public static final int LIMIT = 8192;

    public record Pos(int x, int y, int z) {
        @Override
        public String toString() {
            return x + " " + y + " " + z;
        }
    }

    public record Column(int x, int z) {}

    public enum Kind {
        SURFACE,
        CUT,
        FILL,
        WALL,
        REFIT
    }

    public record Edit(Pos pos, String before, String after, Kind kind) {}

    public interface World {
        /** These reads must reject unloaded or out-of-world positions. */
        String read(Pos pos);

        int ground(int x, int z);

        /** Return null when the block ID is unknown. */
        String defaultState(String id);

        boolean entity(String state);

        boolean foundation(String state);

        boolean writable(Pos pos, String before);

        /** Reject unsupported property values. */
        String parse(String state);
    }

    public BuildPlan {
        edits = List.copyOf(edits);
        skipped = List.copyOf(skipped);
        terrain = Map.copyOf(terrain);
        unchanged = Map.copyOf(unchanged);
    }

    public void validate(World world) {
        for (var entry : terrain.entrySet()) {
            Column c = entry.getKey();
            if (world.ground(c.x, c.z) != entry.getValue()) {
                throw new IllegalArgumentException(
                        "Terrain changed at " + c.x + " " + c.z + ". Preview again.");
            }
        }
        for (var entry : unchanged.entrySet()) {
            if (!entry.getValue().equals(world.read(entry.getKey()))) {
                throw new IllegalArgumentException(
                        "Road clearance changed at " + entry.getKey() + ". Preview again.");
            }
        }
        for (Edit edit : edits) {
            if (!edit.before.equals(world.read(edit.pos))
                    || !world.writable(edit.pos, edit.before)) {
                throw new IllegalArgumentException(
                        "Block or mask changed at " + edit.pos + ". Preview again.");
            }
        }
    }

    public static String id(String state) {
        int start = state.indexOf('[');
        return start == -1 ? state : state.substring(0, start);
    }

    public static String key(String token) {
        String id = token.toLowerCase(Locale.ROOT);
        if (!id.contains(":")) id = "minecraft:" + id;
        if (!id.matches("[a-z0-9_.-]+:[a-z0-9_./-]+"))
            throw new IllegalArgumentException("Invalid block ID: " + token);
        return id;
    }

    static Map<String, String> properties(String state) {
        int open = state.indexOf('[');
        if (open < 0) return Map.of();
        Map<String, String> result = new LinkedHashMap<>();
        for (String field : state.substring(open + 1, state.length() - 1).split(",")) {
            String[] pair = field.split("=", 2);
            result.put(pair[0], pair[1]);
        }
        return result;
    }

    public static boolean matchingSigns(String first, String second) {
        for (String suffix :
                List.of("_wall_hanging_sign", "_hanging_sign", "_wall_sign", "_sign")) {
            boolean a = id(first).endsWith(suffix), b = id(second).endsWith(suffix);
            if (a || b) return a && b;
        }
        return false;
    }

    public List<String> skippedPage(int page) {
        int pages = Math.max(1, (skipped.size() + 5) / 6);
        if (page < 1 || page > pages)
            throw new IllegalArgumentException("Choose a page from 1 to " + pages + ".");
        var lines = new ArrayList<String>();
        lines.add("Skipped matches " + page + "/" + pages + " (" + skipped.size() + " total)");
        lines.addAll(skipped.subList((page - 1) * 6, Math.min(page * 6, skipped.size())));
        return lines;
    }

    public void markers(java.util.function.Consumer<Edit> show) {
        for (Kind kind : Kind.values()) {
            List<Edit> group = edits.stream().filter(edit -> edit.kind == kind).toList();
            int stride = Math.max(1, (group.size() + 63) / 64);
            for (int i = 0; i < group.size(); i += stride) show.accept(group.get(i));
        }
    }
}
