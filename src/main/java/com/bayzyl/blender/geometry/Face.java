package com.bayzyl.blender.geometry;

/** The six sides of a box. X grows east, Y grows up, Z grows south. */
public enum Face {
    WEST(0, false),
    EAST(0, true),
    DOWN(1, false),
    UP(1, true),
    NORTH(2, false),
    SOUTH(2, true);

    private final int axis;
    private final boolean positive;

    Face(int axis, boolean positive) {
        this.axis = axis;
        this.positive = positive;
    }

    /** 0 for X, 1 for Y, 2 for Z. */
    public int axis() {
        return axis;
    }

    public boolean positive() {
        return positive;
    }

    public static Face of(int axis, boolean positive) {
        for (Face face : values()) {
            if (face.axis == axis && face.positive == positive) {
                return face;
            }
        }
        throw new IllegalArgumentException("No axis " + axis + ".");
    }
}
