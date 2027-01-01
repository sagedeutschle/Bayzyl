package com.bayzyl.planning.phases;

import java.util.*;
import java.util.function.Function;

/**
 * A placement consumes one survival item (or a stack of layers) and may occupy two block positions.
 */
public final class PhasePlanner {
    public static final int LIMIT = 8192;

    public enum Face {
        DOWN(0, -1, 0),
        UP(0, 1, 0),
        NORTH(0, 0, -1),
        SOUTH(0, 0, 1),
        WEST(-1, 0, 0),
        EAST(1, 0, 0);
        final int x, y, z;

        Face(int x, int y, int z) {
            this.x = x;
            this.y = y;
            this.z = z;
        }

        Face opposite() {
            return values()[ordinal() ^ 1];
        }

        static Face parse(String value) {
            try {
                return valueOf(value.toUpperCase(Locale.ROOT));
            } catch (IllegalArgumentException e) {
                return null;
            }
        }

        public int bit() {
            return 1 << ordinal();
        }
    }

    public record Pos(int x, int y, int z) implements Comparable<Pos> {
        public Pos toward(Face face) {
            return new Pos(x + face.x, y + face.y, z + face.z);
        }

        @Override
        public int compareTo(Pos other) {
            int c = Integer.compare(y, other.y);
            if (c == 0) c = Integer.compare(z, other.z);
            return c == 0 ? Integer.compare(x, other.x) : c;
        }

        @Override
        public String toString() {
            return x + " " + y + " " + z;
        }
    }

    public record Cell(
            String block,
            String item,
            Map<String, String> state,
            boolean gravity,
            boolean clickable,
            boolean survives,
            int sturdy) {
        public Cell {
            state = Map.copyOf(state);
        }

        String value(String key) {
            return state.getOrDefault(key, "");
        }

        boolean holds(Face face) {
            return (sturdy & face.bit()) != 0;
        }
    }

    public record Stage(
            List<Pos> positions, int placements, SortedMap<String, Integer> materials) {}

    public record Plan(
            List<Stage> stages, SortedMap<String, Integer> materials, List<String> issues) {}

    private record Group(
            Pos origin, List<Pos> parts, String item, int count, List<List<Pos>> supports) {}

    private static final Set<String> UNOBTAINABLE =
            Set.of(
                    "air",
                    "bedrock",
                    "barrier",
                    "light",
                    "end_portal_frame",
                    "end_portal",
                    "nether_portal",
                    "end_gateway",
                    "command_block",
                    "chain_command_block",
                    "repeating_command_block",
                    "structure_block",
                    "structure_void",
                    "jigsaw",
                    "spawner",
                    "trial_spawner",
                    "vault",
                    "reinforced_deepslate",
                    "budding_amethyst",
                    "petrified_oak_slab",
                    "scaffolding",
                    "moving_piston",
                    "piston_head",
                    "water",
                    "lava",
                    "powder_snow",
                    "frogspawn",
                    "suspicious_sand",
                    "suspicious_gravel",
                    "infested_stone",
                    "farmland",
                    "dirt_path",
                    "frosted_ice",
                    "fire",
                    "soul_fire",
                    "test_block",
                    "test_instance_block");

    public static Plan plan(Map<Pos, Cell> selected, Function<Pos, Cell> surroundings) {
        if (selected.size() > LIMIT)
            throw new IllegalArgumentException("Selection exceeds " + LIMIT + " blocks.");
        List<Pos> ordered = selected.keySet().stream().sorted().toList();
        List<String> issues = new ArrayList<>();
        List<Group> groups = new ArrayList<>();
        Function<Pos, Cell> read =
                p -> selected.containsKey(p) ? selected.get(p) : surroundings.apply(p);
        Set<Pos> examined = new HashSet<>();
        for (Pos p : ordered) {
            if (examined.contains(p)) continue;
            Cell cell = selected.get(p);
            List<Pos> parts = parts(p, cell, selected);
            if (parts.isEmpty()) {
                issues.add(
                        p + " " + cell.block + " — include both matching halves in the selection.");
                examined.add(p);
                continue;
            }
            Pos origin = parts.getFirst();
            cell = selected.get(origin);
            examined.addAll(parts);
            String manual = manualReason(cell);
            if (manual == null && parts.stream().anyMatch(pos -> !selected.get(pos).survives))
                manual = "the captured block fails its native survival check.";
            if (manual != null) {
                issues.add(origin + " " + cell.block + " — " + manual);
                continue;
            }
            var dependencies = contacts(origin, cell, parts, read);
            Group g = new Group(origin, parts, cell.item, quantity(cell), dependencies);
            groups.add(g);
        }
        // Reverse edges let a tower thousands of layers tall be scheduled in linear work.
        Map<Pos, List<Group>> watchers = new HashMap<>();
        Set<Pos> available = new HashSet<>();
        for (Group g : groups)
            for (var alternatives : g.supports)
                for (Pos candidate : alternatives) {
                    if (!selected.containsKey(candidate)) available.add(candidate);
                    else watchers.computeIfAbsent(candidate, k -> new ArrayList<>()).add(g);
                }
        Set<Group> pending = new LinkedHashSet<>(groups);
        List<Group> ready = groups.stream().filter(g -> ready(g, available)).toList();
        List<Stage> stages = new ArrayList<>();
        SortedMap<String, Integer> total = new TreeMap<>();
        while (!ready.isEmpty()) {
            SortedMap<String, Integer> shop = new TreeMap<>();
            List<Pos> positions = new ArrayList<>();
            Set<Group> next = new LinkedHashSet<>();
            for (Group g : ready) {
                pending.remove(g);
                shop.merge(g.item, g.count, Integer::sum);
                total.merge(g.item, g.count, Integer::sum);
                positions.addAll(g.parts);
                for (Pos part : g.parts) {
                    available.add(part);
                    next.addAll(watchers.getOrDefault(part, List.of()));
                }
            }
            positions.sort(null);
            stages.add(
                    new Stage(
                            List.copyOf(positions),
                            ready.size(),
                            Collections.unmodifiableSortedMap(shop)));
            ready =
                    next.stream()
                            .filter(pending::contains)
                            .filter(g -> ready(g, available))
                            .toList();
        }
        for (Group g : pending)
            issues.add(
                    g.origin
                            + " "
                            + selected.get(g.origin).block
                            + " — needs an earlier support, suitable terrain or temporary"
                            + " scaffolding.");
        return new Plan(
                List.copyOf(stages), Collections.unmodifiableSortedMap(total), List.copyOf(issues));
    }

    private static boolean ready(Group g, Set<Pos> available) {
        return g.supports.stream()
                .allMatch(clause -> clause.stream().anyMatch(available::contains));
    }

    private static List<Pos> parts(Pos p, Cell c, Map<Pos, Cell> selected) {
        String half = c.value("half"), part = c.value("part");
        boolean pairedHalf = half.equals("upper") || half.equals("lower");
        boolean bed = part.equals("head") || part.equals("foot");
        if (!pairedHalf && !bed) return List.of(p);
        Face face = Face.parse(c.value("facing"));
        if (bed && face == null) return List.of();
        boolean base = bed ? part.equals("foot") : half.equals("lower");
        Face offset = bed ? face : Face.UP;
        Pos other = p.toward(base ? offset : offset.opposite());
        Cell partner = selected.get(other);
        if (partner == null
                || !partner.block.equals(c.block)
                || !partner.value("facing").equals(c.value("facing"))
                || !partner.value("hinge").equals(c.value("hinge"))) return List.of();
        if (!partner.value(bed ? "part" : "half")
                .equals(bed ? (base ? "head" : "foot") : (base ? "upper" : "lower")))
            return List.of();
        return base ? List.of(p, other) : List.of(other, p);
    }

    private static String manualReason(Cell c) {
        String id = c.block;
        if (!id.startsWith("minecraft:")) return "custom placement rules need a manual check.";
        String name = id.substring(10);
        if (c.item == null
                || c.item.equals("minecraft:air")
                || UNOBTAINABLE.contains(name)
                || name.startsWith("infested_")
                || name.startsWith("potted_")
                || name.endsWith("_candle_cake")) {
            return "needs a manual survival acquisition or assembly step.";
        }
        if (name.contains("vine")
                || name.contains("lichen")
                || name.contains("coral")
                || name.contains("sculk_vein")
                || name.contains("dripleaf")
                || name.contains("dripstone")
                || name.contains("chorus")
                || name.contains("kelp")
                || name.contains("seagrass")
                || name.contains("propagule")
                || name.endsWith("sapling")
                || name.endsWith("_crop")
                || name.equals("cactus")
                || name.equals("sugar_cane")
                || name.equals("bamboo")
                || name.equals("tripwire")
                || c.state.containsKey("age")
                || c.state.containsKey("flower_amount") && !name.contains("petals")) {
            return "check growth, substrate or special placement by hand.";
        }
        return null;
    }

    private static int quantity(Cell c) {
        if (c.value("type").equals("double") && c.block.endsWith("_slab")) return 2;
        for (String key :
                List.of(
                        "candles",
                        "pickles",
                        "layers",
                        "eggs",
                        "flower_amount",
                        "segment_amount")) {
            if (!c.value(key).isEmpty()) {
                try {
                    return Math.max(1, Integer.parseInt(c.value(key)));
                } catch (NumberFormatException ignored) {
                    return 1;
                }
            }
        }
        return 1;
    }

    private static List<List<Pos>> contacts(
            Pos p, Cell c, List<Pos> parts, Function<Pos, Cell> read) {
        String id = c.block.substring(10);
        Face facing = Face.parse(c.value("facing"));
        // A clause describes alternative contact faces. Independent clauses must all be available.
        if (parts.size() > 1) {
            List<List<Pos>> supports = new ArrayList<>();
            supports.add(options(p, read, true, Face.DOWN));
            if (c.value("part").equals("foot"))
                supports.add(options(parts.get(1), read, true, Face.DOWN));
            return supports;
        }
        if (id.endsWith("_wall_hanging_sign") && facing != null) {
            Face side = (facing == Face.NORTH || facing == Face.SOUTH) ? Face.EAST : Face.NORTH;
            List<Pos> alternatives = new ArrayList<>(options(p, read, true, side, side.opposite()));
            for (Face direction : List.of(side, side.opposite())) {
                Pos next = p.toward(direction);
                Cell neighbor = read.apply(next);
                if (neighbor != null && neighbor.block.endsWith("_wall_hanging_sign")) {
                    Face f = Face.parse(neighbor.value("facing"));
                    if (f == facing || f == facing.opposite()) alternatives.add(next);
                }
            }
            return List.of(alternatives);
        }
        if (id.endsWith("_hanging_sign") || c.value("hanging").equals("true")) {
            List<Pos> supports = new ArrayList<>(options(p, read, true, Face.UP));
            Pos up = p.toward(Face.UP);
            Cell above = read.apply(up);
            if (above != null
                    && (above.block.endsWith("_hanging_sign")
                            || above.block.endsWith("_chain")
                            || above.block.equals("minecraft:chain"))) supports.add(up);
            return List.of(supports);
        }
        if (c.value("face").equals("ceiling")) return List.of(options(p, read, true, Face.UP));
        if (c.value("face").equals("floor")) return List.of(options(p, read, true, Face.DOWN));
        if (facing != null
                && (id.contains("_wall_")
                        || id.endsWith("_shelf")
                        || id.equals("ladder")
                        || id.equals("wall_torch")
                        || id.equals("tripwire_hook")
                        || c.value("face").equals("wall")))
            return List.of(options(p, read, true, facing.opposite()));
        String slope = c.value("shape");
        if ((id.equals("rail") || id.endsWith("_rail")) && slope.startsWith("ascending_")) {
            Face high = Face.parse(slope.substring("ascending_".length()));
            if (high != null)
                return List.of(options(p, read, true, Face.DOWN), options(p, read, true, high));
        }
        if (id.equals("shelf_mushroom") && facing != null)
            return List.of(options(p, read, true, facing.opposite()));
        if (c.gravity
                || c.state.containsKey("hanging")
                || id.endsWith("_sign")
                || id.endsWith("_banner")
                || id.endsWith("_rail")
                || id.equals("rail")
                || id.endsWith("torch")
                || id.endsWith("_carpet")
                || id.endsWith("_pressure_plate")
                || id.equals("redstone_wire")
                || id.equals("repeater")
                || id.equals("comparator")
                || id.equals("flower_pot")
                || id.equals("snow")
                || id.contains("campfire")
                || id.endsWith("candle")
                || id.endsWith("_petals")
                || id.equals("sea_pickle")
                || id.equals("turtle_egg")) return List.of(options(p, read, true, Face.DOWN));
        // For soft plants and decorations without a clickable or sturdy face,
        // require the existing substrate before suggesting their stage.
        if (!c.clickable && c.sturdy == 0) return List.of(options(p, read, true, Face.DOWN));
        return List.of(options(p, read, false, Face.values()));
    }

    private static List<Pos> options(
            Pos p, Function<Pos, Cell> read, boolean sturdy, Face... directions) {
        List<Pos> result = new ArrayList<>();
        for (Face d : directions) {
            Pos at = p.toward(d);
            Cell other = read.apply(at);
            if (other != null && (sturdy ? other.holds(d.opposite()) : other.clickable))
                result.add(at);
        }
        return result;
    }

    private PhasePlanner() {}
}
