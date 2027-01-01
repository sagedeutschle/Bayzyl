package com.bayzyl.blender.client.edit;

/**
 * The shape of the move handles: three arrows, three squares between them, a turning ring around them and a ball in
 * the middle. All measurements are fractions of the arrow size, which the caller picks so that the handles look the
 * same size at any distance.
 */
public final class ArrowHandles {
    public static final double BALL = 0.13;
    public static final double ARROW_START = 0.22;
    public static final double ARROW_NECK = 0.95;
    public static final double ARROW_TIP = 1.2;
    public static final double SQUARE_NEAR = 0.35;
    public static final double SQUARE_FAR = 0.6;
    public static final double RING = 1.45;
    private static final double ARROW_REACH = 0.09;
    private static final double RING_REACH = 0.07;
    private static final int RING_PARTS = 48;

    private ArrowHandles() {
    }

    /** A point in the middle of a handle. */
    public static Vec spot(Handle handle, Vec centre, double size) {
        return switch (handle) {
            case CENTER -> centre;
            case ARROW_X, ARROW_Y, ARROW_Z -> centre.plus(handle.along().unit().times(size));
            case SQUARE_XY, SQUARE_XZ, SQUARE_YZ -> {
                Vec spot = centre;
                for (Axis axis : Axis.values()) {
                    if (axis != handle.across()) {
                        spot = spot.plus(axis.unit().times(size * (SQUARE_NEAR + SQUARE_FAR) / 2));
                    }
                }
                yield spot;
            }
            case RING -> onRing(centre, size, 45);
        };
    }

    /** A point on the turning ring, with the angle in degrees clockwise from east. */
    public static Vec onRing(Vec centre, double size, double degrees) {
        double radians = Math.toRadians(degrees);
        return centre.plus(new Vec(Math.cos(radians), 0, Math.sin(radians)).times(size * RING));
    }

    /** The nearest handle under the cursor, or null. */
    public static Handle pick(ViewRay ray, Vec centre, double size) {
        Handle picked = null;
        double nearest = Double.POSITIVE_INFINITY;
        for (Handle handle : Handle.values()) {
            double distance = distanceTo(handle, ray, centre, size);
            if (distance < nearest) {
                nearest = distance;
                picked = handle;
            }
        }
        return picked;
    }

    private static double distanceTo(Handle handle, ViewRay ray, Vec centre, double size) {
        return switch (handle) {
            case CENTER -> ray.hitsSegment(centre, centre.plus(new Vec(0, 1e-6, 0)), size * BALL);
            case ARROW_X, ARROW_Y, ARROW_Z -> {
                Vec axis = handle.along().unit();
                yield ray.hitsSegment(centre.plus(axis.times(size * ARROW_START)), centre.plus(axis.times(size * ARROW_TIP)),
                        size * ARROW_REACH);
            }
            case SQUARE_XY, SQUARE_XZ, SQUARE_YZ -> {
                Vec hit = ray.onPlane(centre, handle.across().unit());
                if (hit == null) {
                    yield Double.POSITIVE_INFINITY;
                }
                for (Axis axis : Axis.values()) {
                    double offset = hit.minus(centre).get(axis);
                    if (axis != handle.across() && (offset < size * SQUARE_NEAR || offset > size * SQUARE_FAR)) {
                        yield Double.POSITIVE_INFINITY;
                    }
                }
                yield hit.minus(ray.origin()).length();
            }
            case RING -> {
                double nearest = Double.POSITIVE_INFINITY;
                for (int part = 0; part < RING_PARTS; part++) {
                    nearest = Math.min(nearest, ray.hitsSegment(onRing(centre, size, part * 360.0 / RING_PARTS),
                            onRing(centre, size, (part + 1) * 360.0 / RING_PARTS), size * RING_REACH));
                }
                yield nearest;
            }
        };
    }

    /** The angle of a point around the ring's middle, in degrees clockwise from east. */
    public static double angle(Vec centre, Vec point) {
        return Math.toDegrees(Math.atan2(point.z() - centre.z(), point.x() - centre.x()));
    }

    /** How many quarter turns a drag from one angle to another comes to. */
    public static int quarterTurns(double fromDegrees, double toDegrees) {
        double turned = ((toDegrees - fromDegrees) % 360 + 540) % 360 - 180;
        return (int) Math.round(turned / 90);
    }
}
