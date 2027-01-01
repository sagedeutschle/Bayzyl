package com.bayzyl.planning.diagnostics;

import static org.junit.jupiter.api.Assertions.*;

import com.bayzyl.planning.diagnostics.Survey.*;

import org.junit.jupiter.api.Test;

import java.util.*;
import java.util.function.Function;

class DiagnosticTests {
    private static final Cell AIR = Cell.terrain("air", List.of(), false, false, Flow.DRY, 0);
    private static final Cell STONE =
            Cell.terrain("stone", List.of(Box.FULL), false, false, Flow.SOLID, 0);
    private static final Cell WATER = Cell.terrain("water", List.of(), false, true, Flow.WATER, 8);
    private static final Point FEET = new Point(1, 1, 1);
    private static final Bounds ROOM = new Bounds(new Point(0, 0, 0), new Point(9, 5, 3));

    private static Survey survey(String cmd, Bounds bounds, Function<Point, Cell> reader) {
        return new Survey(bounds, bounds.context(cmd, -64, 319), reader);
    }

    private static Result run(String cmd, Survey s, String... args) {
        return DiagnosticRequest.run(cmd, s, args, FEET, () -> FEET);
    }

    private static String text(Result r) {
        return String.join("\n", r.lines());
    }

    private static void says(Result r, String substring) {
        assertTrue(text(r).contains(substring), () -> text(r));
    }

    @Test
    void plugOpensDownwardAndTracesTheFirstExitWithoutChangingItsSnapshot() {
        Point plug = new Point(2, 3, 1);
        Map<Point, Cell> blocks = new HashMap<>();
        blocks.put(plug.move(-1, 0, 0), WATER);
        blocks.put(plug.move(0, -1, 0), AIR);
        blocks.put(plug.move(0, -2, 0), AIR);
        blocks.put(new Point(1, 1, 1), AIR);
        blocks.put(new Point(0, 1, 1), AIR);
        Survey s = survey("leaktest", ROOM, p -> blocks.getOrDefault(p, STONE));
        Result r = run("leaktest", s, "2", "3", "1");
        says(r, "5 cells");
        says(r, "selection edge at 0 1 1");
        assertEquals(
                List.of(
                        plug,
                        plug.move(0, -1, 0),
                        plug.move(0, -2, 0),
                        new Point(1, 1, 1),
                        new Point(0, 1, 1)),
                r.markers());
        assertSame(STONE, s.at(plug));
    }

    @Test
    void rangeStopsAndMissingContextIsReportedSeparatelyFromDrySupply() {
        Bounds corridor = new Bounds(new Point(-1, 0, 0), new Point(15, 3, 2));
        Survey s =
                survey(
                        "leaktest",
                        corridor,
                        p ->
                                p.equals(new Point(0, 1, 1))
                                        ? WATER
                                        : p.y() == 1 && p.z() == 1 && p.x() > 1 ? AIR : STONE);
        Result r = run("leaktest", s);
        says(r, "7 cells");
        says(r, "Farthest traced water is at 7 1 1");
        says(run("leaktest", survey("leaktest", ROOM, p -> STONE)), "No adjacent water");
        says(run("leaktest", survey("leaktest", ROOM, p -> STONE), "0", "1", "1"), "unknown");
        assertThrows(IllegalArgumentException.class, () -> run("leaktest", s, "20", "1", "1"));
    }

    private static Survey tunnel(Cell obstacle) {
        Bounds b = new Bounds(new Point(0, 1, 1), new Point(5, 1, 1));
        return survey(
                "walktest",
                b,
                p -> {
                    if (p.y() == 0) return STONE;
                    if (p.equals(new Point(3, 2, 1))) return obstacle;
                    return AIR;
                });
    }

    @Test
    void tracesDefaultAndExplicitFeetAndFindsHeadroomThatOnlyABabyFits() {
        String[] endpoints = {"0", "1", "1", "5", "1", "1"};
        Result adult = run("walktest", tunnel(STONE), endpoints);
        says(adult, "No ground route for villager");
        says(adult, "headroom");
        assertTrue(adult.markers().contains(new Point(3, 2, 1)));
        says(
                run("walktest", tunnel(STONE), "baby_villager", "0", "1", "1", "5", "1", "1"),
                "5 steps");
        says(run("walktest", tunnel(AIR)), "5 steps");
        says(run("walktest", tunnel(AIR), endpoints), "5 steps");
    }

    @Test
    void openableDoorDependsOnMobAndStepsSurveyTheSweptHeadroom() {
        Bounds narrow = new Bounds(new Point(0, 1, 1), new Point(4, 2, 1));
        Cell door =
                Cell.terrain(
                        "oak_door",
                        List.of(new Box(0, 0, 0, .19, 1, 1)),
                        true,
                        false,
                        Flow.UNKNOWN,
                        0);
        Survey s =
                survey(
                        "walktest",
                        narrow,
                        p ->
                                p.y() == 0
                                        ? STONE
                                        : p.x() == 2 && (p.y() == 1 || p.y() == 2) ? door : AIR);
        says(run("walktest", s, "villager", "0", "1", "1", "4", "1", "1"), "4 steps");
        says(run("walktest", s, "iron_golem", "0", "1", "1", "4", "1", "1"), "Open the door");
        Survey stair =
                survey(
                        "walktest",
                        narrow,
                        p -> p.y() == 0 || p.x() >= 2 && p.y() == 1 ? STONE : AIR);
        says(run("walktest", stair, "player", "0", "1", "1", "4", "2", "1"), "4 steps");
    }

    @Test
    void testsOccupiedBodyWidthAndHonorsShapesSmallerThanTheWholeBlock() {
        Bounds lane = new Bounds(new Point(0, 1, 1), new Point(4, 1, 1));
        Survey s =
                survey("walktest", lane, p -> p.y() == 0 || p.z() != 1 && p.x() == 2 ? STONE : AIR);
        says(run("walktest", s, "villager"), "4 steps");
        says(run("walktest", s, "iron_golem"), "No ground route");
        Cell lid =
                Cell.terrain(
                        "trapdoor",
                        List.of(new Box(0, .875, 0, 1, 1, 1)),
                        false,
                        false,
                        Flow.UNKNOWN,
                        0);
        says(run("walktest", tunnel(lid), "player"), "5 steps");
        says(run("walktest", tunnel(lid), "villager"), "Raise the ceiling");
    }

    @Test
    void feetCoordinatesInsideABottomSlabUseItsActualTopSurface() {
        Bounds lane = new Bounds(new Point(0, 1, 1), new Point(4, 1, 1));
        Cell slab =
                Cell.terrain(
                        "stone_slab",
                        List.of(new Box(0, 0, 0, 1, .5, 1)),
                        false,
                        false,
                        Flow.UNKNOWN,
                        0);
        Survey s = survey("walktest", lane, p -> p.y() == 1 ? slab : AIR);
        says(run("walktest", s, "0", "1", "1", "4", "1", "1"), "4 steps");
    }

    private static final Point SENSOR = new Point(5, 1, 1);

    private static Cell sensor(int range, int filter, boolean ready) {
        return Cell.acoustic("sculk_sensor", false, false, range, filter, ready);
    }

    private static Survey acoustics(Point sensor, Cell cell) {
        Bounds b = new Bounds(new Point(0, 0, 0), new Point(19, 3, 3));
        return survey("vibrationmap", b, p -> p.equals(sensor) ? cell : AIR);
    }

    @Test
    void woolOccludesInTransitAndWoolShapesDampenOnlyAtTheEventSurface() {
        Survey s = acoustics(SENSOR, sensor(8, 0, true));
        says(
                run("vibrationmap", s, "step", "1", "1", "1", "wool", "3", "1", "1"),
                "heard; with wool: occluded");
        for (String shape : List.of("wool_slab", "wool_stairs")) {
            says(
                    run("vibrationmap", s, "step", "1", "1", "1", shape, "3", "1", "1"),
                    "heard; with " + shape + ": heard");
            says(
                    run("vibrationmap", s, "step", "1", "1", "1", shape, "1", "0", "1"),
                    "source dampened");
            says(
                    run("vibrationmap", s, "explode", "1", "1", "1", shape, "1", "0", "1"),
                    "with " + shape + ": heard");
        }
    }

    @Test
    void rangeBoundariesCalibrationCooldownAndLocalPlacementAreIndependent() {
        says(
                run("vibrationmap", acoustics(new Point(9, 1, 1), sensor(8, 0, true)), "step"),
                "heard");
        says(
                run("vibrationmap", acoustics(new Point(10, 1, 1), sensor(8, 0, true)), "step"),
                "outside range");
        Survey calibrated = acoustics(new Point(17, 1, 1), sensor(16, 10, true));
        says(run("vibrationmap", calibrated, "block_open"), "frequency 10");
        says(run("vibrationmap", calibrated, "block_open"), "heard");
        says(run("vibrationmap", calibrated, "step"), "calibrated to 10");
        says(
                run("vibrationmap", acoustics(SENSOR, sensor(16, -1, true)), "step"),
                "input strength unknown");
        says(run("vibrationmap", acoustics(SENSOR, sensor(8, 0, false)), "step"), "cooling down");
        says(
                run("vibrationmap", acoustics(FEET, sensor(8, 0, true)), "block_place"),
                "ignores its own");
    }

    @Test
    void diagonallyGrazingOneWoolBlockLeavesAnOpenRay() {
        Point target = new Point(4, 1, 4);
        Bounds b = new Bounds(new Point(0, 0, 0), new Point(5, 2, 5));
        Survey s = survey("vibrationmap", b, p -> p.equals(target) ? sensor(8, 0, true) : AIR);
        says(
                run("vibrationmap", s, "step", "1", "1", "1", "wool", "2", "1", "1"),
                "with wool: heard");
        says(
                run("vibrationmap", s, "step", "1", "1", "1", "wool", "2", "1", "2"),
                "with wool: occluded");
    }

    @Test
    void lookRayStopsBeforeUnloadedChunksAtPositiveAndNegativeCoordinates() {
        assertEquals(5, Survey.lookDistance(10.3, 0, 1, 0, (x, z) -> x == 0));
        assertEquals(5, Survey.lookDistance(-10.3, 0, -1, 0, (x, z) -> x == -1));
        assertEquals(64, Survey.lookDistance(5, 5, 0, 0, (x, z) -> true));
        assertEquals(0, Survey.lookDistance(15.8, 15.8, .7, .7, (x, z) -> x == z));
    }

    @Test
    void validatesLimitsBeforeReadingAndBoundsPreviewOutput() {
        Bounds huge =
                new Bounds(
                        new Point(-29_000_000, -64, -29_000_000),
                        new Point(29_000_000, 319, 29_000_000));
        assertThrows(
                IllegalArgumentException.class,
                () -> survey("walktest", huge, p -> fail("unexpected read")));
        Bounds impossible =
                new Bounds(new Point(Integer.MAX_VALUE, 0, 0), new Point(Integer.MAX_VALUE, 0, 0));
        assertThrows(
                IllegalArgumentException.class, () -> impossible.context("walktest", -64, 319));
        List<Point> path = new ArrayList<>();
        for (int i = 0; i < 300; i++) path.add(new Point(i, 1, 1));
        List<Point> sampled = new Result(List.of(), path).markers();
        assertEquals(96, sampled.size());
        assertEquals(path.getLast(), sampled.getLast());
        assertThrows(
                IllegalArgumentException.class, () -> run("walktest", tunnel(AIR), "skeleton"));
        assertThrows(
                IllegalArgumentException.class,
                () -> run("vibrationmap", acoustics(SENSOR, sensor(8, 0, true)), "foo"));
    }
}
