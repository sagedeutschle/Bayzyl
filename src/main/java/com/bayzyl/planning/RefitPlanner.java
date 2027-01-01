package com.bayzyl.planning;

import com.bayzyl.planning.BuildPlan.*;

import java.util.*;

public final class RefitPlanner {
    private RefitPlanner() {}

    public static BuildPlan preview(World world, Pos a, Pos b, String from, String to) {
        from = BuildPlan.key(from);
        to = BuildPlan.key(to);
        if (from.equals(to))
            throw new IllegalArgumentException("Choose two different materials or families.");
        int minX = Math.min(a.x(), b.x()), maxX = Math.max(a.x(), b.x());
        int minY = Math.min(a.y(), b.y()), maxY = Math.max(a.y(), b.y());
        int minZ = Math.min(a.z(), b.z()), maxZ = Math.max(a.z(), b.z());
        long width = (long) maxX - minX + 1,
                height = (long) maxY - minY + 1,
                depth = (long) maxZ - minZ + 1;
        if (width > BuildPlan.LIMIT
                || height > BuildPlan.LIMIT
                || depth > BuildPlan.LIMIT
                || width * height * depth > BuildPlan.LIMIT) {
            throw new IllegalArgumentException(
                    "Refit previews allow " + BuildPlan.LIMIT + " selected blocks.");
        }
        var edits = new LinkedHashMap<Pos, Edit>();
        var skipped = new ArrayList<String>();
        for (int y = minY; y <= maxY; y++)
            for (int z = minZ; z <= maxZ; z++)
                for (int x = minX; x <= maxX; x++) {
                    Pos pos = new Pos(x, y, z);
                    String before = world.read(pos);
                    String target = target(BuildPlan.id(before), from, to);
                    if (target == null) continue;
                    String base = world.defaultState(target);
                    String reason = null;
                    if (!world.writable(pos, before)) reason = "protected or masked";
                    else if (base == null) reason = "missing " + target;
                    else if ((world.entity(before) || world.entity(base))
                            && !BuildPlan.matchingSigns(before, base)) {
                        reason = "block-entity data";
                    } else if (!BuildPlan.properties(before)
                            .keySet()
                            .equals(BuildPlan.properties(base).keySet())) {
                        reason = "incompatible properties on " + target;
                    } else {
                        try {
                            String after =
                                    world.parse(
                                            target
                                                    + before.substring(
                                                            BuildPlan.id(before).length()));
                            edits.put(pos, new Edit(pos, before, after, Kind.REFIT));
                        } catch (IllegalArgumentException badState) {
                            reason = "unsupported state on " + target;
                        }
                    }
                    if (reason != null)
                        skipped.add(pos + " " + BuildPlan.id(before) + " — " + reason);
                }
        var unpaired = new ArrayList<Pos>();
        for (Edit edit : edits.values()) {
            Pos mate = partner(edit);
            if (mate == null) continue;
            Edit other = edits.get(mate);
            if (other == null
                    || !BuildPlan.id(other.before()).equals(BuildPlan.id(edit.before()))
                    || !edit.pos().equals(partner(other))) unpaired.add(edit.pos());
        }
        for (Pos pos : unpaired) {
            skipped.add(
                    pos
                            + " "
                            + BuildPlan.id(edits.remove(pos).before())
                            + " — both halves must be eligible");
        }
        String summary = "Refit " + edits.size() + " blocks. Skipped " + skipped.size() + ".";
        if (!skipped.isEmpty()) summary += " /refit skipped 1 lists each match.";
        return new BuildPlan(new ArrayList<>(edits.values()), skipped, summary, Map.of(), Map.of());
    }

    private static Pos partner(Edit edit) {
        var state = BuildPlan.properties(edit.before());
        Pos p = edit.pos();
        if ("upper".equals(state.get("half"))) return new Pos(p.x(), p.y() - 1, p.z());
        if ("lower".equals(state.get("half"))) return new Pos(p.x(), p.y() + 1, p.z());
        if (!state.containsKey("part") || !BuildPlan.id(edit.before()).endsWith("_bed"))
            return null;
        int step = "foot".equals(state.get("part")) ? 1 : -1;
        return switch (state.get("facing")) {
            case "east" -> new Pos(p.x() + step, p.y(), p.z());
            case "west" -> new Pos(p.x() - step, p.y(), p.z());
            case "south" -> new Pos(p.x(), p.y(), p.z() + step);
            default -> new Pos(p.x(), p.y(), p.z() - step);
        };
    }

    static String target(String id, String from, String to) {
        if (id.equals(from)) return to;
        if (id.startsWith(from + "_")) return to + id.substring(from.length());
        int fromColon = from.indexOf(':'), toColon = to.indexOf(':');
        String stripped =
                from.substring(0, fromColon + 1) + "stripped_" + from.substring(fromColon + 1);
        if (id.startsWith(stripped + "_"))
            return to.substring(0, toColon + 1)
                    + "stripped_"
                    + to.substring(toColon + 1)
                    + id.substring(stripped.length());
        return null;
    }
}
