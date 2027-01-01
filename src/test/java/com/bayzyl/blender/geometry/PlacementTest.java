package com.bayzyl.blender.geometry;

import com.bayzyl.ClipboardTransforms;
import org.junit.jupiter.api.Test;

import java.util.ArrayList;
import java.util.HashSet;
import java.util.List;
import java.util.Set;

import static org.junit.jupiter.api.Assertions.assertArrayEquals;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

final class PlacementTest {
    private static final Box SOURCE = new Box(-4, 60, 7, -2, 61, 10); // 3 x 2 x 4

    /** Every combination of quarter turns and flips. */
    static List<Placement> everyPlacement(Box source, int destX, int destY, int destZ) {
        List<Placement> placements = new ArrayList<>();
        for (int turns = 0; turns < 4; turns++) {
            for (int flips = 0; flips < 8; flips++) {
                placements.add(new Placement(source, destX, destY, destZ, turns,
                        (flips & 1) != 0, (flips & 2) != 0, (flips & 4) != 0));
            }
        }
        return placements;
    }

    @Test
    void everyBlockGetsItsOwnPlaceAndCanBeTracedBack() {
        for (Placement placement : everyPlacement(SOURCE, 100, -20, 5)) {
            Box destination = placement.destination();
            assertEquals(SOURCE.volume(), destination.volume());
            Set<List<Integer>> landed = new HashSet<>();
            for (int x = SOURCE.minX(); x <= SOURCE.maxX(); x++) {
                for (int y = SOURCE.minY(); y <= SOURCE.maxY(); y++) {
                    for (int z = SOURCE.minZ(); z <= SOURCE.maxZ(); z++) {
                        int dx = placement.destX(x, z);
                        int dy = placement.destY(y);
                        int dz = placement.destZ(x, z);
                        assertTrue(destination.contains(dx, dy, dz), placement + " sent a block outside its box");
                        assertTrue(landed.add(List.of(dx, dy, dz)), placement + " put two blocks in one place");
                        assertEquals(x, placement.sourceX(dx, dz), placement.toString());
                        assertEquals(y, placement.sourceY(dy), placement.toString());
                        assertEquals(z, placement.sourceZ(dx, dz), placement.toString());
                    }
                }
            }
            assertEquals(SOURCE.volume(), landed.size());
        }
    }

    @Test
    void aPlainMoveShiftsEveryBlockByTheSameAmount() {
        Placement placement = Placement.shift(SOURCE, 24, 3, -7);
        assertEquals(SOURCE.shifted(24, 3, -7), placement.destination());
        assertEquals(-3 + 24, placement.destX(-3, 8));
        assertEquals(60 + 3, placement.destY(60));
        assertEquals(8 - 7, placement.destZ(-3, 8));
    }

    @Test
    void turnsMatchTheRotationTheRestOfBayzylUses() {
        for (int turns = 0; turns < 4; turns++) {
            Placement placement = new Placement(SOURCE, 0, 0, 0, turns, false, false, false);
            int[] east = ClipboardTransforms.rotateVectorY(1, 0, turns * 90);
            int[] south = ClipboardTransforms.rotateVectorY(0, 1, turns * 90);
            assertArrayEquals(east, new int[]{
                    placement.destX(-3, 8) - placement.destX(-4, 8), placement.destZ(-3, 8) - placement.destZ(-4, 8)});
            assertArrayEquals(south, new int[]{
                    placement.destX(-4, 9) - placement.destX(-4, 8), placement.destZ(-4, 9) - placement.destZ(-4, 8)});
        }
    }

    @Test
    void turnsAreCountedAroundTheClock() {
        assertEquals(new Placement(SOURCE, 0, 0, 0, 3, false, false, false),
                new Placement(SOURCE, 0, 0, 0, -1, false, false, false));
        assertEquals(new Placement(SOURCE, 0, 0, 0, 0, false, false, false),
                new Placement(SOURCE, 0, 0, 0, 4, false, false, false));
    }

    @Test
    void aQuarterTurnSwapsTheFootprint() {
        Box turned = new Placement(SOURCE, 0, 0, 0, 1, false, false, false).destination();
        assertEquals(4, turned.sizeX());
        assertEquals(2, turned.sizeY());
        assertEquals(3, turned.sizeZ());
    }

    @Test
    void copiesInALineStepByTheSameDistance() {
        Placement first = Placement.shift(SOURCE, 5, 0, -2);
        assertEquals(first, first.copy(1));
        assertEquals(SOURCE.shifted(15, 0, -6), first.copy(3).destination());
    }

    @Test
    void placementsThatWouldLeaveTheNumberRangeAreRefused() {
        Box ahead = SOURCE.shifted(100, 0, 0);
        assertThrows(IllegalArgumentException.class, () -> Placement.shift(ahead, Integer.MAX_VALUE, 0, 0));
        assertThrows(IllegalArgumentException.class,
                () -> new Placement(SOURCE, Integer.MAX_VALUE - 1, 0, 0, 0, false, false, false));
        assertThrows(IllegalArgumentException.class, () -> Placement.shift(SOURCE, 1 << 30, 0, 0).copy(64));
    }

    @Test
    void boxesKnowTheirSizeEvenWhenHuge() {
        assertEquals(30_000_001L * 384L * 30_000_001L, new Box(0, -64, 0, 30_000_000, 319, 30_000_000).volume());
        assertEquals(Long.MAX_VALUE, new Box(-30_000_000, -2048, -30_000_000, 30_000_000, 2047, 30_000_000).volume(),
                "too many to count must not wrap around to a small number");
        assertThrows(IllegalArgumentException.class, () -> new Box(1, 0, 0, 0, 0, 0));
        assertEquals(new Box(0, 1, 2, 3, 4, 5), Box.between(3, 1, 5, 0, 4, 2));
    }

    @Test
    void draggingAFacePastTheOppositeOneStopsAtOneBlock() {
        Box box = new Box(0, 0, 0, 9, 9, 9);
        assertEquals(new Box(0, 0, 0, 14, 9, 9), box.withFace(Face.EAST, 14));
        assertEquals(new Box(0, 0, 0, 0, 9, 9), box.withFace(Face.EAST, -5));
        assertEquals(new Box(9, 0, 0, 9, 9, 9), box.withFace(Face.WEST, 30));
        assertEquals(new Box(0, -3, 0, 9, 9, 9), box.withFace(Face.DOWN, -3));
    }
}
