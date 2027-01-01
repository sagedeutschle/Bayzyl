package com.bayzyl.planning;

import static org.junit.jupiter.api.Assertions.*;

import com.bayzyl.planning.BuildPlan.*;

import org.junit.jupiter.api.Test;

import java.util.*;

class PlanningSessionTest {
    private static final class Terrain implements PlanningSession.Context {
        Pos a = new Pos(0, 64, 0), b = new Pos(12, 64, 0);
        final Map<Column, Integer> heights = new HashMap<>();
        final Map<Pos, String> blocks = new HashMap<>();
        final List<Edit> markers = new ArrayList<>();
        final Set<Pos> protectedBlocks = new HashSet<>();
        int applied;

        public String dimension() {
            return "overworld";
        }

        public Pos first() {
            return a;
        }

        public Pos second() {
            return b;
        }

        public int ground(int x, int z) {
            return heights.getOrDefault(new Column(x, z), 64);
        }

        public String read(Pos p) {
            return blocks.getOrDefault(p, p.y() <= 64 ? "minecraft:stone" : "minecraft:air");
        }

        public String defaultState(String id) {
            return switch (id) {
                case "minecraft:oak_stairs", "minecraft:poplar_stairs" ->
                        id + "[facing=north,half=bottom,shape=straight,waterlogged=false]";
                case "minecraft:oak_door", "minecraft:poplar_door" ->
                        id + "[facing=north,half=lower]";
                case "minecraft:poplar_planks",
                        "minecraft:oak_planks",
                        "minecraft:stone",
                        "minecraft:gravel",
                        "minecraft:stone_bricks",
                        "minecraft:clay" ->
                        id;
                default -> null;
            };
        }

        public boolean entity(String s) {
            return s.contains("chest");
        }

        public boolean writable(Pos pos, String s) {
            return !protectedBlocks.contains(pos);
        }

        public boolean foundation(String s) {
            return true;
        }

        public String parse(String s) {
            return s;
        }

        public void show(Edit e) {
            markers.add(e);
        }

        public void apply(BuildPlan plan) {
            applied++;
            plan.edits().forEach(e -> blocks.put(e.pos(), e.after()));
        }
    }

    @Test
    void sharedCommandAliasesPreviewAndApplyOnlyOnce() {
        var v = new Terrain();
        var commands = new PlanningSession();
        var result = commands.run("roadplanner", v, new String[] {"preview", "width:5"});
        assertTrue(result.getFirst().contains("Direct road"));
        assertTrue(v.blocks.isEmpty());
        assertFalse(v.markers.isEmpty());
        commands.run("roadplan", v, new String[] {"apply"});
        for (int z = -2; z <= 2; z++) assertEquals("minecraft:gravel", v.read(new Pos(6, 64, z)));
        assertEquals("minecraft:stone", v.read(new Pos(6, 64, 3)));
        assertEquals(1, v.applied);
        assertThrows(
                IllegalArgumentException.class,
                () -> commands.run("roadplanner", v, new String[] {"apply"}));
    }

    @Test
    void slopeForcesSwitchbackAndProducesRetainingWalls() {
        var v = new Terrain();
        v.b = new Pos(18, 72, 0);
        var p =
                RoadPlanner.preview(
                        v, v.a, v.b, new String[] {"width:5", "slope:4", "radius:3", "fill:12"});
        assertTrue(p.summary().contains("Switchback"));
        assertTrue(p.edits().stream().anyMatch(e -> e.kind() == Kind.WALL));
        assertTrue(p.edits().stream().anyMatch(e -> e.kind() == Kind.FILL));
        assertTrue(
                p.edits().stream().anyMatch(e -> e.pos().equals(v.b) && e.kind() == Kind.SURFACE));
        assertThrows(
                IllegalArgumentException.class,
                () -> RoadPlanner.preview(v, v.a, v.b, new String[] {"fill:2"}));
    }

    @Test
    void staleAndProtectedPreviewsNeverWrite() {
        var v = new Terrain();
        var c = new PlanningSession();
        c.run("roadplanner", v, new String[] {"preview"});
        v.protectedBlocks.add(v.a);
        assertThrows(
                IllegalArgumentException.class,
                () -> c.run("roadplanner", v, new String[] {"apply"}));
        assertEquals(0, v.applied);
        assertTrue(v.blocks.isEmpty());
        v.protectedBlocks.clear();
        v.blocks.put(v.a, "minecraft:chest");
        assertThrows(
                IllegalArgumentException.class,
                () -> RoadPlanner.preview(v, v.a, v.b, new String[0]));
        v.blocks.clear();
        c.run("roadplanner", v, new String[] {"preview"});
        v.b = new Pos(10, 64, 0);
        assertThrows(
                IllegalArgumentException.class,
                () -> c.run("roadplanner", v, new String[] {"apply"}));
    }

    @Test
    void anObstructionBelowAnUnchangedCanopyInvalidatesTheRoad() {
        var world = new Terrain();
        var session = new PlanningSession();
        world.heights.put(new Column(6, 0), 68);
        world.blocks.put(new Pos(6, 68, 0), "minecraft:stone");
        session.run("roadplan", world, new String[] {"preview"});
        world.blocks.put(new Pos(6, 65, 0), "minecraft:chest");
        assertThrows(
                IllegalArgumentException.class,
                () -> session.run("roadplanner", world, new String[] {"apply"}));
        assertEquals(0, world.applied);
    }

    @Test
    void refitPreservesEveryPropertyAndExplainsEachSkippedMatch() {
        var v = new Terrain();
        v.b = new Pos(3, 64, 0);
        String props = "[facing=east,half=top,shape=inner_right,waterlogged=true]";
        v.blocks.put(v.a, "minecraft:oak_stairs" + props);
        v.blocks.put(new Pos(1, 64, 0), "minecraft:oak_door[facing=east,half=lower]");
        v.blocks.put(new Pos(2, 64, 0), "minecraft:oak_missing");
        var c = new PlanningSession();
        var preview = c.run("refit", v, new String[] {"preview", "oak", "poplar"});
        assertTrue(preview.getFirst().contains("Skipped 2"));
        assertEquals(0, v.applied);
        var skips = c.run("refit", v, new String[] {"skipped", "1"});
        assertTrue(skips.stream().anyMatch(s -> s.contains("1 64 0") && s.contains("halves")));
        assertTrue(skips.stream().anyMatch(s -> s.contains("2 64 0") && s.contains("missing")));
        c.run("refit", v, new String[] {"apply"});
        assertEquals("minecraft:poplar_stairs" + props, v.read(v.a));
        assertTrue(v.read(new Pos(1, 64, 0)).startsWith("minecraft:oak_door"));
    }
}
