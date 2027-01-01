package com.bayzyl.blender.client.edit;

/** The parts of the arrows that can be dragged. */
public enum Handle {
    CENTER(null, null),
    ARROW_X(Axis.X, null),
    ARROW_Y(Axis.Y, null),
    ARROW_Z(Axis.Z, null),
    SQUARE_XY(null, Axis.Z),
    SQUARE_XZ(null, Axis.Y),
    SQUARE_YZ(null, Axis.X),
    RING(null, null);

    private final Axis along;
    private final Axis across;

    Handle(Axis along, Axis across) {
        this.along = along;
        this.across = across;
    }

    /** The axis an arrow moves along, or null. */
    public Axis along() {
        return along;
    }

    /** The one axis a square leaves alone, or null. */
    public Axis across() {
        return across;
    }
}
