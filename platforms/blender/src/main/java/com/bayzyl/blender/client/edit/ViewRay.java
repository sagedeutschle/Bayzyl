package com.bayzyl.blender.client.edit;

/** The line from the viewer's eye through the mouse cursor. */
public record ViewRay(Vec origin, Vec direction) {
    /** Beyond this a hand movement of one pixel would mean many blocks. */
    private static final double FARTHEST = 512;
    /** Below this angle (as a sine) an axis covers too little of the screen to read a position from. */
    private static final double SMALLEST_ANGLE = 0.12;

    public ViewRay {
        direction = direction.normalized();
    }

    public static ViewRay towards(Vec eye, Vec target) {
        return new ViewRay(eye, target.minus(eye));
    }

    public Vec at(double distance) {
        return origin.plus(direction.times(distance));
    }

    /** Where the cursor meets a plane, or null if it misses or meets it too far away to be useful. */
    public Vec onPlane(Vec point, Vec normal) {
        double slope = direction.dot(normal);
        if (Math.abs(slope) < 1e-9) {
            return null;
        }
        double distance = point.minus(origin).dot(normal) / slope;
        return distance > 0 && distance <= FARTHEST ? at(distance) : null;
    }

    /**
     * How far along an axis through {@code point} the cursor is, or NaN when the axis points nearly straight at the
     * viewer. Reads the position off the plane that holds the axis and best faces the viewer.
     */
    public double along(Vec point, Vec axis) {
        Vec toPoint = point.minus(origin);
        Vec side = axis.cross(toPoint);
        if (side.length() < toPoint.length() * SMALLEST_ANGLE) {
            return Double.NaN;
        }
        Vec hit = onPlane(point, side.cross(axis));
        return hit == null ? Double.NaN : hit.minus(point).dot(axis);
    }

    /** The distance at which the cursor passes within {@code radius} of a line segment, or infinity. */
    double hitsSegment(Vec from, Vec to, double radius) {
        Vec span = to.minus(from);
        Vec toStart = from.minus(origin);
        double along = direction.dot(span);
        double length = span.dot(span);
        double spread = length - along * along;
        double part;
        if (spread < length * 1e-9) {
            // Looking straight down the segment, so its nearer end is what the viewer sees.
            part = toStart.length() <= to.minus(origin).length() ? 0 : 1;
        } else {
            part = Math.clamp((along * direction.dot(toStart) - span.dot(toStart)) / spread, 0, 1);
        }
        double distance = from.plus(span.times(part)).minus(origin).dot(direction);
        if (distance <= 0) {
            return Double.POSITIVE_INFINITY;
        }
        Vec passing = at(distance);
        double nearest = Math.clamp(passing.minus(from).dot(span) / length, 0, 1);
        double gap = passing.minus(from.plus(span.times(nearest))).length();
        return gap <= radius ? distance : Double.POSITIVE_INFINITY;
    }

    /** The distance to a cube, or infinity. */
    double hitsCube(Vec centre, double half) {
        double near = 0;
        double far = Double.POSITIVE_INFINITY;
        for (Axis axis : Axis.values()) {
            double start = origin.get(axis) - centre.get(axis);
            double speed = direction.get(axis);
            if (Math.abs(speed) < 1e-12) {
                if (Math.abs(start) > half) {
                    return Double.POSITIVE_INFINITY;
                }
                continue;
            }
            double one = (-half - start) / speed;
            double other = (half - start) / speed;
            near = Math.max(near, Math.min(one, other));
            far = Math.min(far, Math.max(one, other));
        }
        return near <= far ? near : Double.POSITIVE_INFINITY;
    }
}
