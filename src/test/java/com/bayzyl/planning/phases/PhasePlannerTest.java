package com.bayzyl.planning.phases;

import static org.junit.jupiter.api.Assertions.*;

import com.bayzyl.planning.phases.PhasePlanner.*;

import org.junit.jupiter.api.Test;

import java.util.*;

class PhasePlannerTest {
    private static Cell block(String name, String item, int sturdy, Map<String, String> props) {
        return new Cell("minecraft:" + name, "minecraft:" + item, props, false, true, true, sturdy);
    }

    private static final Cell LOG = block("poplar_log", "poplar_log", 63, Map.of());
    private static final Pos FOOT = new Pos(0, 0, 0);

    private static Plan plan(Map<Pos, Cell> cells, Set<Pos> terrain) {
        return PhasePlanner.plan(cells, p -> terrain.contains(p) ? LOG : null);
    }

    @Test
    void campsiteSchedulesEveryAttachmentAfterItsSupport() {
        Map<Pos, Cell> cells = new HashMap<>();
        for (int y = 0; y <= 3; y++) cells.put(new Pos(0, y, 0), LOG);
        cells.put(new Pos(1, 3, 0), LOG);
        cells.put(new Pos(2, 3, 0), LOG);
        cells.put(
                new Pos(1, 1, 0),
                block("poplar_shelf", "poplar_shelf", 0, Map.of("facing", "east")));
        cells.put(
                new Pos(1, 2, 0), block("poplar_hanging_sign", "poplar_hanging_sign", 0, Map.of()));
        cells.put(new Pos(2, 2, 0), block("lantern", "lantern", 0, Map.of("hanging", "true")));
        Plan p = plan(cells, Set.of(new Pos(0, -1, 0)));
        assertTrue(p.issues().isEmpty(), p.issues().toString());
        assertEquals(
                Map.of(
                        "minecraft:poplar_log",
                        6,
                        "minecraft:poplar_shelf",
                        1,
                        "minecraft:poplar_hanging_sign",
                        1,
                        "minecraft:lantern",
                        1),
                p.materials());
        assertLater(p, new Pos(0, 1, 0), new Pos(1, 1, 0));
        assertLater(p, new Pos(1, 3, 0), new Pos(1, 2, 0));
        assertLater(p, new Pos(2, 3, 0), new Pos(2, 2, 0));
    }

    private static void assertLater(Plan p, Pos support, Pos attachment) {
        int s = -1, a = -1;
        for (int i = 0; i < p.stages().size(); i++) {
            if (p.stages().get(i).positions().contains(support)) s = i;
            if (p.stages().get(i).positions().contains(attachment)) a = i;
        }
        assertTrue(
                s >= 0 && a > s, attachment + " must follow " + support + " (" + a + "," + s + ")");
    }

    @Test
    void bedsDoorsAndDoubleSlabsProduceActualSurvivalQuantities() {
        var door = Map.of("facing", "north", "half", "lower", "hinge", "right");
        var doorUpper = Map.of("facing", "north", "half", "upper", "hinge", "right");
        var cells =
                Map.of(
                        FOOT,
                        block(
                                "straw_bed",
                                "straw_bed",
                                0,
                                Map.of("part", "foot", "facing", "west")),
                        new Pos(-1, 0, 0),
                        block(
                                "straw_bed",
                                "straw_bed",
                                0,
                                Map.of("part", "head", "facing", "west")),
                        new Pos(1, 0, 0),
                        block("poplar_door", "poplar_door", 0, door),
                        new Pos(1, 1, 0),
                        block("poplar_door", "poplar_door", 0, doorUpper),
                        new Pos(2, 0, 0),
                        block("poplar_slab", "poplar_slab", 63, Map.of("type", "double")));
        var p =
                plan(
                        cells,
                        Set.of(
                                new Pos(0, -1, 0),
                                new Pos(-1, -1, 0),
                                new Pos(1, -1, 0),
                                new Pos(2, -1, 0)));
        assertTrue(p.issues().isEmpty());
        assertEquals(
                Map.of(
                        "minecraft:straw_bed",
                        1,
                        "minecraft:poplar_door",
                        1,
                        "minecraft:poplar_slab",
                        2),
                p.materials());
        assertEquals(5, p.stages().getFirst().positions().size());
        assertEquals(3, p.stages().getFirst().placements());
    }

    @Test
    void unmatchedUnsupportedAndCyclicAttachmentsStayOutOfTheReadyList() {
        var cells =
                Map.of(
                        FOOT,
                        block(
                                "straw_bed",
                                "straw_bed",
                                0,
                                Map.of("part", "foot", "facing", "west")),
                        new Pos(3, 2, 0),
                        block("poplar_shelf", "poplar_shelf", 63, Map.of("facing", "west")),
                        new Pos(4, 2, 0),
                        block("poplar_shelf", "poplar_shelf", 63, Map.of("facing", "east")),
                        new Pos(8, 0, 0),
                        block("bedrock", "bedrock", 63, Map.of()));
        var p = plan(cells, Set.of(new Pos(8, -1, 0)));
        assertTrue(p.stages().isEmpty());
        assertEquals(4, p.issues().size());
        assertTrue(p.issues().stream().anyMatch(s -> s.contains("both matching halves")));
        assertTrue(p.materials().isEmpty());
    }

    @Test
    void wallHangingSignCanUseEitherLateralSupportButNotItsBackingWall() {
        Cell sign =
                block(
                        "poplar_wall_hanging_sign",
                        "poplar_hanging_sign",
                        0,
                        Map.of("facing", "north"));
        assertEquals(1, plan(Map.of(FOOT, sign), Set.of(new Pos(1, 0, 0))).stages().size());
        assertEquals(1, plan(Map.of(FOOT, sign), Set.of(new Pos(-1, 0, 0))).stages().size());
        assertTrue(plan(Map.of(FOOT, sign), Set.of(new Pos(0, 0, 1))).stages().isEmpty());
    }

    @Test
    void projectedOutlineMovesTheSelectionMinimumAndUsesBoundedPages() {
        Map<Pos, Cell> cells = new HashMap<>();
        Set<Pos> terrain = new HashSet<>();
        for (int x = 0; x < 30; x++) {
            cells.put(new Pos(x, 3, 0), LOG);
            terrain.add(new Pos(x, 2, 0));
        }
        var p = plan(cells, terrain);
        List<PhaseView.Point> points = new ArrayList<>();
        List<String> lines = new ArrayList<>();
        var out =
                new PhaseView.Output() {
                    public void outline(List<PhaseView.Point> positions) {
                        points.addAll(positions);
                    }

                    public void line(String line) {
                        lines.add(line);
                    }
                };
        var request = PhaseView.parse("outline 1 2 at 100 50 30".split(" "));
        PhaseView.render(p, new Pos(0, 3, 0), request, out);
        assertEquals(120, points.size());
        assertTrue(
                points.stream()
                        .allMatch(
                                point ->
                                        point.x() > 124
                                                && point.x() < 130
                                                && point.y() > 50
                                                && point.y() < 51
                                                && point.z() > 30
                                                && point.z() < 31));
        assertTrue(lines.getFirst().contains("2/2"));
        assertThrows(
                IllegalArgumentException.class,
                () -> PhaseView.render(p, FOOT, PhaseView.parse("outline 1 3".split(" ")), out));
        assertThrows(
                IllegalArgumentException.class,
                () -> PhaseView.parse("outline 1 at fern 3 4".split(" ")));
    }
}
