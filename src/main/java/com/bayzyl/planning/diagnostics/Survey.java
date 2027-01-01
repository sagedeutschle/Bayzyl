package com.bayzyl.planning.diagnostics;

import java.util.ArrayList;
import java.util.Collections;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.function.BiPredicate;
import java.util.function.Function;

/** Read cache confined to a preflighted, loaded cuboid for one command. */
public final class Survey {
    public static final int SELECTION_LIMIT = 32768;
    public static final int READ_LIMIT = 131072;
    static final int[][] SIDES = {{1, 0}, {-1, 0}, {0, 1}, {0, -1}};

    public record Point(int x, int y, int z) {
        public Point move(int dx, int dy, int dz) {
            return new Point(x + dx, y + dy, z + dz);
        }

        public double distanceSquared(Point p) {
            double dx = (double) x - p.x, dy = (double) y - p.y, dz = (double) z - p.z;
            return dx * dx + dy * dy + dz * dz;
        }

        @Override
        public String toString() {
            return x + " " + y + " " + z;
        }
    }

    public record Bounds(Point min, Point max) {
        public boolean has(Point p) {
            return p.x >= min.x
                    && p.x <= max.x
                    && p.y >= min.y
                    && p.y <= max.y
                    && p.z >= min.z
                    && p.z <= max.z;
        }

        public void limit(int cap) {
            long volume = 1;
            for (long span :
                    new long[] {1L + max.x - min.x, 1L + max.y - min.y, 1L + max.z - min.z}) {
                if (span <= 0 || span > cap / volume)
                    throw new IllegalArgumentException("Area exceeds the " + cap + "-block limit.");
                volume *= span;
            }
        }

        public Bounds context(String command, int floor, int ceiling) {
            limit(SELECTION_LIMIT);
            if (min.x < -30_000_000
                    || min.z < -30_000_000
                    || max.x >= 30_000_000
                    || max.z >= 30_000_000)
                throw new IllegalArgumentException(
                        "The selection crosses the world coordinate limit.");
            if (min.y < floor || max.y > ceiling)
                throw new IllegalArgumentException(
                        "The selection crosses the world's height limit.");
            int side = command.equals("leaktest") ? 0 : 1;
            int down = command.equals("walktest") ? 2 : side;
            int up = command.equals("walktest") ? 3 : 0;
            Bounds bounds =
                    new Bounds(
                            new Point(min.x - side, Math.max(floor, min.y - down), min.z - side),
                            new Point(max.x + side, Math.min(ceiling, max.y + up), max.z + side));
            bounds.limit(READ_LIMIT);
            return bounds;
        }
    }

    public record Box(double x0, double y0, double z0, double x1, double y1, double z1) {
        public static final Box FULL = new Box(0, 0, 0, 1, 1, 1);

        boolean coversCenter() {
            return x0 <= .5 && x1 >= .5 && z0 <= .5 && z1 >= .5;
        }
    }

    public enum Flow {
        DRY,
        WATER,
        SOLID,
        UNKNOWN
    }

    public record Cell(
            String id,
            List<Box> boxes,
            boolean openableDoor,
            boolean hazard,
            Flow flow,
            int waterStrength,
            boolean dampens,
            boolean occludes,
            int radius,
            int filter,
            boolean ready) {
        public static Cell terrain(
                String id, List<Box> boxes, boolean door, boolean hazard, Flow flow, int strength) {
            return new Cell(id, boxes, door, hazard, flow, strength, false, false, 0, 0, true);
        }

        public static Cell acoustic(
                String id, boolean damp, boolean occlude, int radius, int filter, boolean ready) {
            return new Cell(
                    id,
                    List.of(),
                    false,
                    false,
                    Flow.UNKNOWN,
                    0,
                    damp,
                    occlude,
                    radius,
                    filter,
                    ready);
        }
    }

    public record Result(List<String> lines, List<Point> markers) {
        public Result {
            lines = List.copyOf(lines);
            if (markers.size() > 96) {
                List<Point> sampled = new ArrayList<>();
                for (int i = 0; i < 96; i++)
                    sampled.add(markers.get(i * (markers.size() - 1) / 95));
                markers = sampled;
            }
            markers = List.copyOf(markers);
        }

        static Result message(String line, Point point) {
            return new Result(List.of(line), List.of(point));
        }
    }

    public final Bounds area;
    public final Bounds context;
    private final Function<Point, Cell> reader;
    private final Map<Point, Cell> cells = new HashMap<>();

    public Survey(Bounds area, Bounds context, Function<Point, Cell> reader) {
        area.limit(SELECTION_LIMIT);
        context.limit(READ_LIMIT);
        this.area = area;
        this.context = context;
        this.reader = reader;
    }

    Cell at(Point point) {
        return context.has(point) ? cells.computeIfAbsent(point, reader) : null;
    }

    public void requireSelected(Point point) {
        if (!area.has(point))
            throw new IllegalArgumentException("Point " + point + " is outside the selection.");
    }

    /** Stop the native targeting ray before it could read a block in an unloaded chunk. */
    public static int lookDistance(
            double x, double z, double dx, double dz, BiPredicate<Integer, Integer> loaded) {
        int oldX = (int) Math.floor(x) >> 4;
        int oldZ = (int) Math.floor(z) >> 4;
        if (!loaded.test(oldX, oldZ)) return 0;
        for (int distance = 1; distance <= 64; distance++) {
            int newX = (int) Math.floor(x + dx * distance) >> 4;
            int newZ = (int) Math.floor(z + dz * distance) >> 4;
            if (oldX != newX || oldZ != newZ) {
                // The one-block segment may touch either side of a chunk corner.
                if (!loaded.test(newX, newZ)
                        || !loaded.test(oldX, newZ)
                        || !loaded.test(newX, oldZ)) return distance - 1;
                oldX = newX;
                oldZ = newZ;
            }
        }
        return 64;
    }

    static List<Point> path(Map<Point, Point> paths, Point end) {
        List<Point> result = new ArrayList<>();
        for (Point p = end; p != null; p = paths.get(p)) result.add(p);
        Collections.reverse(result);
        return result;
    }
}
