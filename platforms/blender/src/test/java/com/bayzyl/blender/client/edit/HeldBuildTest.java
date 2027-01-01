package com.bayzyl.blender.client.edit;

import com.bayzyl.blender.geometry.Box;
import com.bayzyl.blender.geometry.Placement;
import org.junit.jupiter.api.Test;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertTrue;

final class HeldBuildTest {
    private static final Box CASTLE = new Box(10, 64, -5, 17, 80, 5); // 8 x 17 x 11
    private static final Facing EAST = new Facing(Axis.X, 1);

    private final HeldBuild held = HeldBuild.selection(CASTLE);

    private void type(String keys) {
        for (char key : keys.toCharArray()) {
            assertTrue(held.type(key, EAST), "the key " + key + " was not taken");
        }
    }

    @Test
    void untilItMovesItIsWhereItWas() {
        assertEquals(Placement.shift(CASTLE, 0, 0, 0), held.placement());
        assertTrue(held.unchanged());
    }

    @Test
    void anExactDistanceIsLockTypeEnter() {
        held.toggleLock(Axis.X);
        type("24");
        assertEquals(Placement.shift(CASTLE, 24, 0, 0), held.placement());
        type("-");
        assertEquals(Placement.shift(CASTLE, -24, 0, 0), held.placement());
        held.backspace();
        assertEquals(Placement.shift(CASTLE, -2, 0, 0), held.placement());
        held.backspace();
        assertEquals(Placement.shift(CASTLE, 0, 0, 0), held.placement());
    }

    @Test
    void withoutALockTypingMovesAwayFromTheViewer() {
        held.type('7', new Facing(Axis.Z, -1));
        assertEquals(Placement.shift(CASTLE, 0, 0, -7), held.placement());
        assertEquals(Axis.Z, held.typingAxis());
    }

    @Test
    void typingOnAnotherAxisKeepsTheFirstDistance() {
        held.toggleLock(Axis.X);
        type("5");
        held.toggleLock(Axis.Y);
        type("3");
        assertEquals(Placement.shift(CASTLE, 5, 3, 0), held.placement());
        held.toggleLock(Axis.Y);
        assertNull(held.lock(), "pressing the same axis again unlocks it");
        assertEquals(Placement.shift(CASTLE, 5, 3, 0), held.placement());
    }

    @Test
    void absurdDistancesStopGrowing() {
        held.toggleLock(Axis.X);
        type("99999999999");
        assertTrue(Math.abs(held.placement().destX()) < 30_000_000);
    }

    @Test
    void turningKeepsTheMiddleWhereItWas() {
        double middleX = (CASTLE.minX() + CASTLE.maxX() + 1) / 2.0;
        double middleZ = (CASTLE.minZ() + CASTLE.maxZ() + 1) / 2.0;
        for (int turns = 1; turns <= 4; turns++) {
            held.turn(1);
            Box now = held.placement().destination();
            assertTrue(Math.abs((now.minX() + now.maxX() + 1) / 2.0 - middleX) <= 0.5);
            assertTrue(Math.abs((now.minZ() + now.maxZ() + 1) / 2.0 - middleZ) <= 0.5);
        }
        assertTrue(held.unchanged(), "four quarter turns are a full circle");
        held.turn(-1);
        assertEquals(3, held.placement().quarterTurns());
    }

    /** The flip applies to what is on screen, not to how the build looked before it was turned. */
    @Test
    void aFlipAfterATurnMirrorsWhatYouSee() {
        held.turn(1);
        Placement turned = held.placement();
        held.flip(Axis.X);
        Placement flipped = held.placement();
        Box at = turned.destination();
        assertEquals(at, flipped.destination());
        for (int x = CASTLE.minX(); x <= CASTLE.maxX(); x++) {
            for (int z = CASTLE.minZ(); z <= CASTLE.maxZ(); z++) {
                assertEquals(at.minX() + at.maxX() - turned.destX(x, z), flipped.destX(x, z));
                assertEquals(turned.destZ(x, z), flipped.destZ(x, z));
            }
        }
        held.flip(Axis.X);
        assertEquals(turned, held.placement());
    }

    @Test
    void draggingMovesInWholeBlocksFromWhereItStarted() {
        held.moveBy(3, 0, 0);
        held.beginDrag();
        held.dragAlong(Axis.X, 4.4);
        assertEquals(Placement.shift(CASTLE, 7, 0, 0), held.placement());
        held.dragAlong(Axis.X, -1.6);
        assertEquals(Placement.shift(CASTLE, 1, 0, 0), held.placement());
        held.dragAlong(Axis.X, Double.NaN);
        assertEquals(Placement.shift(CASTLE, 1, 0, 0), held.placement(), "no reading means no change");
        held.beginDrag();
        held.dragBy(new Vec(2.2, 9.0, -3.9), Axis.Y);
        assertEquals(Placement.shift(CASTLE, 3, 0, -4), held.placement(), "a square leaves its third axis alone");
    }

    @Test
    void draggingAfterTypingStartsAFreshNumber() {
        held.toggleLock(Axis.X);
        type("12");
        held.beginDrag();
        held.dragAlong(Axis.X, 3);
        held.type('4', EAST);
        assertEquals(Placement.shift(CASTLE, 4, 0, 0), held.placement());
    }

    @Test
    void copiesOnlyExistWhileCopying() {
        assertFalse(held.addCopy(1));
        held.toggleCopy();
        assertTrue(held.addCopy(1));
        assertTrue(held.addCopy(1));
        assertEquals(3, held.copies());
        held.addCopy(-5);
        assertEquals(1, held.copies());
        for (int i = 0; i < 100; i++) {
            held.addCopy(1);
        }
        assertEquals(64, held.copies());
        held.toggleCopy();
        assertEquals(1, held.copies(), "a move has no copies");
    }

    @Test
    void theReadoutSaysWhatWillHappen() {
        assertEquals("Move", held.readout());
        held.moveBy(24, 0, -3);
        assertEquals("Move  X +24  Z -3", held.readout());
        held.turn(1);
        held.flip(Axis.Y);
        assertEquals("Move  X +24  Z -3  turned 90°  flipped Y", held.readout());
        held.toggleCopy();
        held.addCopy(2);
        assertEquals("Copy  X +24  Z -3  turned 90°  flipped Y  3 in a line", held.readout());
    }

    @Test
    void aClipboardStandsOnTheGroundUnderTheCursor() {
        HeldBuild paste = HeldBuild.clipboard(5, 9, 4);
        paste.standOn(100, 70, -20);
        Box at = paste.placement().destination();
        assertEquals(70, at.minY());
        assertTrue(at.contains(100, 70, -20));
        assertEquals(98, at.minX());
        assertEquals("Paste", paste.readout());
        paste.turn(1);
        assertEquals(70, paste.placement().destination().minY());
        assertTrue(paste.placement().destination().contains(100, 70, -20));
        assertFalse(paste.unchanged(), "a paste always does something");
    }

    @Test
    void aPasteTouchesASurfaceWithoutStickingIntoIt() {
        for (int[] size : new int[][]{{7, 5, 4}, {8, 5, 3}}) {
            HeldBuild held = HeldBuild.clipboard(size[0], size[1], size[2]);
            held.standAgainst(100, 64, 50, 0, 1, 0);
            assertEquals(64, held.placement().destination().minY(), "on the ground");
            held.standAgainst(100, 64, 50, 0, -1, 0);
            assertEquals(64, held.placement().destination().maxY(), "under a ceiling");
            held.standAgainst(100, 64, 50, 1, 0, 0);
            assertEquals(100, held.placement().destination().minX(), "east of a wall");
            held.standAgainst(100, 64, 50, -1, 0, 0);
            assertEquals(100, held.placement().destination().maxX(), "west of a wall");
            held.turn(1);
            held.standAgainst(100, 64, 50, 0, 0, 1);
            assertEquals(50, held.placement().destination().minZ(), "turned, south of a wall");
            held.standAgainst(100, 64, 50, 0, 0, -1);
            assertEquals(50, held.placement().destination().maxZ(), "turned, north of a wall");
        }
    }
}
