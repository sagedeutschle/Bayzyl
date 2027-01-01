package com.bayzyl.blender.client.edit;

import com.bayzyl.blender.geometry.Box;
import com.bayzyl.blender.geometry.Face;

/** The small cubes on the sides of the selection that stretch it. */
public final class SideHandles {
    /** Half the width of a cube, as a fraction of the arrow size. */
    public static final double HALF = 0.11;
    /** On a small selection the cubes step out this far, past the arrows and their ring. */
    private static final double CLEAR_OF_ARROWS = 1.75;

    private SideHandles() {
    }

    public static Vec middle(Box box) {
        return new Vec(box.minX() + box.sizeX() / 2.0, box.minY() + box.sizeY() / 2.0, box.minZ() + box.sizeZ() / 2.0);
    }

    public static Axis axis(Face face) {
        return Axis.values()[face.axis()];
    }

    public static Vec outward(Face face) {
        return axis(face).unit().times(face.positive() ? 1 : -1);
    }

    /** The middle of the side itself. */
    public static Vec onSide(Box box, Face face) {
        return middle(box).plus(outward(face).times(half(box, face)));
    }

    public static Vec spot(Box box, Face face, double size) {
        return middle(box).plus(outward(face).times(Math.max(half(box, face), size * CLEAR_OF_ARROWS)));
    }

    /** True if the viewer is on the outer side of this handle. Handles behind the box cannot be grabbed. */
    public static boolean facesViewer(Box box, Face face, double size, Vec eye) {
        return eye.minus(spot(box, face, size)).dot(outward(face)) > 0;
    }

    public static Face pick(ViewRay ray, Box box, double size) {
        Face picked = null;
        double nearest = Double.POSITIVE_INFINITY;
        for (Face face : Face.values()) {
            if (!facesViewer(box, face, size, ray.origin())) {
                continue;
            }
            double distance = ray.hitsCube(spot(box, face, size), size * HALF * 1.3);
            if (distance < nearest) {
                nearest = distance;
                picked = face;
            }
        }
        return picked;
    }

    /** The side's new coordinate after pulling it by a distance along its axis. */
    public static int pulled(Box box, Face face, double distance) {
        return box.coordinate(face) + (int) Math.round(distance);
    }

    private static double half(Box box, Face face) {
        return switch (axis(face)) {
            case X -> box.sizeX() / 2.0;
            case Y -> box.sizeY() / 2.0;
            case Z -> box.sizeZ() / 2.0;
        };
    }
}
