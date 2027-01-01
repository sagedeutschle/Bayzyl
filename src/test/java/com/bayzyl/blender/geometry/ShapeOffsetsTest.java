package com.bayzyl.blender.geometry;

import com.bayzyl.shape.ShapeOffsets;
import org.junit.jupiter.api.Test;

import java.util.HashSet;
import java.util.Set;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

final class ShapeOffsetsTest {
    private static Set<Long> set(long[] offsets) {
        Set<Long> result = new HashSet<>();
        for (long offset : offsets) {
            assertTrue(result.add(offset), "a block was listed twice");
        }
        return result;
    }

    @Test
    void offsetsPackAndUnpackBelowZero() {
        for (int value : new int[]{-300, -1, 0, 1, 300}) {
            long packed = ShapeOffsets.pack(value, -value, value * 2);
            assertEquals(value, ShapeOffsets.x(packed));
            assertEquals(-value, ShapeOffsets.y(packed));
            assertEquals(value * 2, ShapeOffsets.z(packed));
        }
    }

    @Test
    void aHollowSphereIsTheSkinOfTheSolidOne() {
        Set<Long> solid = set(ShapeOffsets.sphere(6, 4, 6, false));
        Set<Long> hollow = set(ShapeOffsets.sphere(6, 4, 6, true));

        assertTrue(solid.containsAll(hollow));
        assertFalse(hollow.contains(ShapeOffsets.pack(0, 0, 0)));
        assertTrue(hollow.contains(ShapeOffsets.pack(6, 0, 0)));
        assertTrue(hollow.contains(ShapeOffsets.pack(0, 4, 0)));
    }

    @Test
    void cylindersStandOnTheAnchorAndPyramidsNarrowUpward() {
        Set<Long> cylinder = set(ShapeOffsets.cylinder(3, 3, 5, false));
        assertTrue(cylinder.contains(ShapeOffsets.pack(0, 0, 0)));
        assertTrue(cylinder.contains(ShapeOffsets.pack(3, 4, 0)));
        assertFalse(cylinder.contains(ShapeOffsets.pack(0, 5, 0)));
        assertFalse(cylinder.contains(ShapeOffsets.pack(0, -1, 0)));

        Set<Long> pyramid = set(ShapeOffsets.pyramid(4, false));
        assertEquals(49 + 25 + 9 + 1, pyramid.size());
        assertTrue(pyramid.contains(ShapeOffsets.pack(0, 3, 0)));
    }

    /**
     * Mixes and masked shapes come from points of their own, which players' builds already rely on. The sizes are what
     * the plugin placed before these points were shared with the mod.
     */
    @Test
    void mixedShapesKeepTheirOwnOutline() {
        assertEquals(286, set(ShapeOffsets.mixedPyramid(5, false)).size());
        assertEquals(165, set(ShapeOffsets.pyramid(5, false)).size());
        assertEquals(121, set(ShapeOffsets.mixedPyramid(5, true)).size());
        assertEquals(350, set(ShapeOffsets.mixedSphere(5, 5, 5, true)).size());
        assertEquals(278, set(ShapeOffsets.sphere(5, 5, 5, true)).size());
        assertEquals(1_250, set(ShapeOffsets.mixedSphere(10, 10, 10, true)).size());
        assertEquals(set(ShapeOffsets.sphere(6, 4, 5, false)), set(ShapeOffsets.mixedSphere(6, 4, 5, false)));
        assertEquals(set(ShapeOffsets.cylinder(6, 4, 3, false)), set(ShapeOffsets.mixedCylinder(6, 4, 3, false)));
        assertTrue(set(ShapeOffsets.mixedCylinder(6, 4, 3, true)).containsAll(set(ShapeOffsets.cylinder(6, 4, 3, true))));
    }

    @Test
    void aBallIsNotTheSameAsTheRoundedSphere() {
        Set<Long> ball = set(ShapeOffsets.ball(3));
        assertTrue(ball.contains(ShapeOffsets.pack(3, 0, 0)));
        assertFalse(ball.contains(ShapeOffsets.pack(3, 1, 0)), "3-1-0 is more than 3 away");
        assertTrue(set(ShapeOffsets.sphere(3, 3, 3, false)).contains(ShapeOffsets.pack(3, 1, 0)));
        assertEquals(123, ball.size());
        assertEquals(29, set(ShapeOffsets.disc(3)).size());
    }
}
