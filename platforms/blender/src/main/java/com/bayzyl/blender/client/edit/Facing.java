package com.bayzyl.blender.client.edit;

/** The axis someone is mostly looking along, and which way. */
public record Facing(Axis axis, int sign) {
    public static Facing of(Vec look) {
        Axis axis = Axis.Y;
        if (Math.abs(look.y()) <= Math.max(Math.abs(look.x()), Math.abs(look.z()))) {
            axis = Math.abs(look.x()) > Math.abs(look.z()) ? Axis.X : Axis.Z;
        }
        return new Facing(axis, look.get(axis) < 0 ? -1 : 1);
    }
}
