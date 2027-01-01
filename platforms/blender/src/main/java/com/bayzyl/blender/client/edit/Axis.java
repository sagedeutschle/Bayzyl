package com.bayzyl.blender.client.edit;

/** The three directions of the world. X runs east, Y up and Z south. */
public enum Axis {
    X(new Vec(1, 0, 0)),
    Y(new Vec(0, 1, 0)),
    Z(new Vec(0, 0, 1));

    private final Vec unit;

    Axis(Vec unit) {
        this.unit = unit;
    }

    public Vec unit() {
        return unit;
    }
}
