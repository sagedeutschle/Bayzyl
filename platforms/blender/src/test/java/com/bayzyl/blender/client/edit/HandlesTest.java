package com.bayzyl.blender.client.edit;

import com.bayzyl.blender.geometry.Box;
import com.bayzyl.blender.geometry.Face;
import org.junit.jupiter.api.Test;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertTrue;

final class HandlesTest {
    private static final Vec CENTRE = new Vec(0, 64, 0);
    private static final Vec EYE = new Vec(12, 74, 14);

    private static ViewRay at(Vec target) {
        return ViewRay.towards(EYE, target);
    }

    @Test
    void everyHandleCanBePickedAtItsOwnSpot() {
        double size = 3;
        for (Handle handle : Handle.values()) {
            assertEquals(handle, ArrowHandles.pick(at(ArrowHandles.spot(handle, CENTRE, size)), CENTRE, size), handle.name());
        }
        assertNull(ArrowHandles.pick(at(CENTRE.plus(new Vec(-6, 0, 0))), CENTRE, size));
        assertNull(ArrowHandles.pick(ViewRay.towards(EYE, EYE.plus(EYE.minus(CENTRE))), CENTRE, size), "nothing behind the viewer");
    }

    @Test
    void theHandleInFrontWins() {
        // Straight down from above, the tip of the Y arrow hides the ball in the middle.
        ViewRay down = ViewRay.towards(new Vec(0, 80, 0), CENTRE);
        assertEquals(Handle.ARROW_Y, ArrowHandles.pick(down, CENTRE, 3));
    }

    @Test
    void theCursorReadsAPositionAlongAnAxis() {
        for (double wanted : new double[]{-8, -0.5, 0, 3, 11}) {
            Vec point = CENTRE.plus(Axis.X.unit().times(wanted));
            assertEquals(wanted, at(point).along(CENTRE, Axis.X.unit()), 1e-6);
        }
    }

    /** An axis pointing at the eye covers almost no screen, so a tiny hand movement would mean a huge distance. */
    @Test
    void anAxisPointingAtTheViewerGivesNoReading() {
        ViewRay along = ViewRay.towards(new Vec(20, 64.3, 0), CENTRE);
        assertTrue(Double.isNaN(along.along(CENTRE, Axis.X.unit())));
        assertFalse(Double.isNaN(along.along(CENTRE, Axis.Y.unit())));
    }

    @Test
    void theCursorReadsAPositionOnAPlane() {
        Vec hit = at(new Vec(5, 64, -2)).onPlane(CENTRE, Axis.Y.unit());
        assertEquals(5, hit.x(), 1e-6);
        assertEquals(-2, hit.z(), 1e-6);
        assertNull(ViewRay.towards(EYE, EYE.plus(new Vec(1, 0.5, 0))).onPlane(CENTRE, Axis.Y.unit()), "above the horizon");
        assertNull(ViewRay.towards(EYE, EYE.plus(new Vec(1, -0.001, 0))).onPlane(CENTRE, Axis.Y.unit()), "too far to mean anything");
    }

    @Test
    void theRingCountsQuarterTurns() {
        assertEquals(0, ArrowHandles.quarterTurns(10, 40));
        assertEquals(1, ArrowHandles.quarterTurns(10, 70));
        assertEquals(-1, ArrowHandles.quarterTurns(10, -60));
        assertEquals(1, ArrowHandles.quarterTurns(170, -110), "across the seam of the circle");
        assertEquals(2, Math.abs(ArrowHandles.quarterTurns(0, 180)));
    }

    @Test
    void sidesOfTheSelectionCanBeGrabbedAndPulled() {
        Box box = new Box(-10, 60, -10, 9, 69, 9);
        Vec eye = new Vec(40, 90, 45);
        for (Face face : new Face[]{Face.EAST, Face.UP, Face.SOUTH}) {
            Vec spot = SideHandles.spot(box, face, 2);
            assertEquals(face, SideHandles.pick(ViewRay.towards(eye, spot), box, 2), face.name());
        }
        // The far sides are hidden behind the box, so a click there means something else.
        assertNull(SideHandles.pick(ViewRay.towards(eye, SideHandles.spot(box, Face.WEST, 2)), box, 2));
        assertEquals(14, SideHandles.pulled(box, Face.EAST, 4.7));
        assertEquals(-14, SideHandles.pulled(box, Face.WEST, -4.2));
    }

    /** On a tiny selection the side handles step outwards, so they never sit under the arrows. */
    @Test
    void sideHandlesStayClearOfTheArrows() {
        Box block = new Box(0, 64, 0, 0, 64, 0);
        double size = 3;
        Vec middle = SideHandles.middle(block);
        for (Face face : Face.values()) {
            double away = SideHandles.spot(block, face, size).minus(middle).length();
            assertTrue(away > size * 1.2, face + " is only " + away + " away");
        }
    }

    @Test
    void facingFollowsTheLook() {
        assertEquals(new Facing(Axis.Z, 1), Facing.of(new Vec(0.1, -0.2, 0.9)));
        assertEquals(new Facing(Axis.X, -1), Facing.of(new Vec(-0.8, -0.5, 0.3)));
        assertEquals(new Facing(Axis.Y, -1), Facing.of(new Vec(0.1, -0.95, 0.1)));
    }
}
