package com.bayzyl.planning;

import com.bayzyl.planning.BuildPlan.*;

import java.util.*;

public final class RoadPlanner {
    private RoadPlanner() {}

    private record Point(double x, double z) {
        Point shift(double dx, double dz) {
            return new Point(x + dx, z + dz);
        }

        double distance(Point other) {
            return Math.hypot(x - other.x, z - other.z);
        }
    }

    private record Surface(int y, double distance) {}

    private record Options(
            int width,
            int slope,
            int radius,
            int cut,
            int fill,
            int wallHeight,
            String surface,
            String wall) {}

    private static final String AIR = "minecraft:air";

    public static BuildPlan preview(World world, Pos start, Pos end, String[] tokens) {
        Options o = options(world, tokens);
        Point a = new Point(start.x(), start.z()), b = new Point(end.x(), end.z());
        double length = a.distance(b);
        if (length < 1 || length > 192)
            throw new IllegalArgumentException(
                    "Mark different horizontal endpoints within 192 blocks.");
        double dx = (b.x - a.x) / length, dz = (b.z - a.z) / length;
        String first = null;
        Map<Column, Integer> ground = new HashMap<>();
        // Try the direct grade first, then paired 90-degree bends on either side of the endpoints.
        for (int offset = 0; offset <= 64; offset += 4) {
            for (int sign : offset == 0 ? new int[] {1} : new int[] {1, -1}) {
                if (offset != 0
                        && (offset < o.radius + (o.width - 1) / 2
                                || length < 2 * o.radius + o.width)) continue;
                var points = new ArrayList<Point>();
                points.add(a);
                if (offset != 0) {
                    points.add(a.shift(-dz * offset * sign, dx * offset * sign));
                    points.add(b.shift(-dz * offset * sign, dx * offset * sign));
                }
                points.add(b);
                try {
                    List<Point> path = rounded(points, o.radius);
                    return grade(world, ground, path, start, end, o, offset != 0);
                } catch (IllegalArgumentException blocked) {
                    if (first == null) first = blocked.getMessage();
                }
            }
        }
        throw new IllegalArgumentException(
                "No route within 64 blocks either side. First constraint: " + first);
    }

    private static Options options(World world, String[] tokens) {
        Map<String, String> opts = new HashMap<>();
        Set<String> keys =
                Set.of(
                        "width",
                        "slope",
                        "radius",
                        "cut",
                        "fill",
                        "wallheight",
                        "surface",
                        "retaining");
        for (String token : tokens) {
            String[] parts = token.split(":", 2);
            if (parts.length != 2
                    || !keys.contains(parts[0])
                    || parts[1].isBlank()
                    || opts.put(parts[0], parts[1]) != null)
                throw new IllegalArgumentException("Invalid or duplicate road option: " + token);
        }
        int width = number(opts, "width", 5, 1, 11);
        if (width % 2 == 0)
            throw new IllegalArgumentException(
                    "Road width must be odd for a centered path (1–11).");
        int radius = number(opts, "radius", 3, 1, 24);
        return new Options(
                width,
                number(opts, "slope", 4, 1, 16),
                radius,
                number(opts, "cut", 8, 0, 32),
                number(opts, "fill", 8, 0, 32),
                number(opts, "wallheight", 8, 0, 32),
                material(world, opts.getOrDefault("surface", "gravel")),
                material(world, opts.getOrDefault("retaining", "stone_bricks")));
    }

    private static int number(
            Map<String, String> opts, String key, int fallback, int min, int max) {
        String raw = opts.get(key);
        if (raw == null) return fallback;
        try {
            int v = Integer.parseInt(raw);
            if (v >= min && v <= max) return v;
        } catch (NumberFormatException ignored) {
        }
        throw new IllegalArgumentException(
                key + " must be an integer from " + min + " to " + max + ".");
    }

    private static String material(World world, String name) {
        String state = world.defaultState(BuildPlan.key(name));
        if (state == null || world.entity(state) || !world.foundation(state)) {
            throw new IllegalArgumentException(
                    "Use a full solid block without block data storage: " + name);
        }
        return state;
    }

    /** Straight segments joined by tangent circular arcs. Input bends are right angles. */
    private static List<Point> rounded(List<Point> corners, int radius) {
        List<Point> path = new ArrayList<>();
        path.add(corners.getFirst());
        for (int i = 1; i < corners.size() - 1; i++) {
            Point prev = corners.get(i - 1), p = corners.get(i), next = corners.get(i + 1);
            double ux = (p.x - prev.x) / p.distance(prev), uz = (p.z - prev.z) / p.distance(prev);
            double vx = (next.x - p.x) / p.distance(next), vz = (next.z - p.z) / p.distance(next);
            Point entry = p.shift(-ux * radius, -uz * radius);
            Point center = entry.shift(vx * radius, vz * radius);
            line(path, entry);
            double angle = Math.atan2(entry.z - center.z, entry.x - center.x);
            double turn = Math.copySign(Math.PI / 2, ux * vz - uz * vx);
            int steps = (int) Math.ceil(Math.PI * radius);
            for (int j = 1; j <= steps; j++) {
                double t = angle + turn * j / steps;
                path.add(center.shift(radius * Math.cos(t), radius * Math.sin(t)));
            }
        }
        line(path, corners.getLast());
        return path;
    }

    private static void line(List<Point> path, Point to) {
        Point from = path.getLast();
        int n = (int) Math.ceil(from.distance(to) * 2);
        for (int i = 1; i <= n; i++)
            path.add(from.shift((to.x - from.x) * i / n, (to.z - from.z) * i / n));
    }

    private static BuildPlan grade(
            World world,
            Map<Column, Integer> groundCache,
            List<Point> path,
            Pos a,
            Pos b,
            Options o,
            boolean bent) {
        double[] station = new double[path.size()];
        for (int i = 1; i < path.size(); i++)
            station[i] = station[i - 1] + path.get(i - 1).distance(path.get(i));
        double length = station[station.length - 1];
        if (Math.abs(b.y() - a.y()) * o.slope > length + 0.00001)
            throw new IllegalArgumentException(
                    "A "
                            + Math.abs(b.y() - a.y())
                            + "-block climb needs "
                            + Math.abs(b.y() - a.y()) * o.slope
                            + " horizontal blocks at slope 1:"
                            + o.slope
                            + ".");
        Map<Column, Surface> road = new LinkedHashMap<>();
        int half = o.width / 2;
        for (int i = 0; i < path.size(); i++) {
            Point p = path.get(i);
            int cx = (int) Math.round(p.x), cz = (int) Math.round(p.z);
            int y = (int) Math.round(a.y() + (b.y() - a.y()) * station[i] / length);
            for (int dz = -half; dz <= half; dz++)
                for (int dx = -half; dx <= half; dx++) {
                    if (dx * dx + dz * dz > half * half) continue;
                    Column c = new Column(cx + dx, cz + dz);
                    double dist = Math.hypot(c.x() - p.x, c.z() - p.z);
                    Surface old = road.get(c);
                    if (old == null || dist < old.distance) road.put(c, new Surface(y, dist));
                }
        }
        Map<Column, Integer> terrain = new HashMap<>();
        List<Edit> edits = new ArrayList<>();
        Map<Pos, String> unchanged = new HashMap<>();
        EnumMap<Kind, Integer> counts = new EnumMap<>(Kind.class);
        String core = world.defaultState("minecraft:stone");
        for (var cell : road.entrySet()) {
            Column c = cell.getKey();
            int y = cell.getValue().y;
            int top = groundCache.computeIfAbsent(c, k -> world.ground(k.x(), k.z()));
            terrain.put(c, top);
            if (top - y > o.cut || y - top > o.fill)
                throw new IllegalArgumentException(
                        "At "
                                + c.x()
                                + " "
                                + c.z()
                                + " the route needs "
                                + (top > y ? (top - y) + " cut" : (y - top) + " fill")
                                + ".");
            boolean edge =
                    !road.containsKey(new Column(c.x() - 1, c.z()))
                            || !road.containsKey(new Column(c.x() + 1, c.z()))
                            || !road.containsKey(new Column(c.x(), c.z() - 1))
                            || !road.containsKey(new Column(c.x(), c.z() + 1));
            if (edge && y - top - 1 > o.wallHeight)
                throw new IllegalArgumentException(
                        "Retaining wall at "
                                + c.x()
                                + " "
                                + c.z()
                                + " exceeds "
                                + o.wallHeight
                                + " blocks.");
            for (int h = Math.min(y, top + 1); h <= Math.max(y + 2, top); h++) {
                Pos pos = new Pos(c.x(), h, c.z());
                Kind kind = h > y ? Kind.CUT : h == y ? Kind.SURFACE : edge ? Kind.WALL : Kind.FILL;
                String after =
                        switch (kind) {
                            case CUT -> AIR;
                            case SURFACE -> o.surface;
                            case WALL -> o.wall;
                            default -> core;
                        };
                String before = world.read(pos);
                if (before.equals(after)) {
                    // A change below the highest block can obstruct an excavated road while leaving
                    // the heightmap untouched.
                    if (h <= top) unchanged.put(pos, before);
                    continue;
                }
                if (world.entity(before) || !world.writable(pos, before))
                    throw new IllegalArgumentException("Protected or masked block at " + pos + ".");
                edits.add(new Edit(pos, before, after, kind));
                counts.merge(kind, 1, Integer::sum);
                if (edits.size() > BuildPlan.LIMIT)
                    throw new IllegalArgumentException(
                            "Road exceeds " + BuildPlan.LIMIT + " changes.");
            }
        }
        String summary =
                (bent ? "Switchback" : "Direct road")
                        + ", "
                        + Math.round(length)
                        + " blocks long, width "
                        + o.width
                        + ", maximum centerline slope 1:"
                        + o.slope
                        + ". Surface "
                        + counts.getOrDefault(Kind.SURFACE, 0)
                        + ", cut "
                        + counts.getOrDefault(Kind.CUT, 0)
                        + ", fill "
                        + counts.getOrDefault(Kind.FILL, 0)
                        + ", retaining wall "
                        + counts.getOrDefault(Kind.WALL, 0)
                        + ". Markers: white surface, red cut, green fill, amber wall.";
        return new BuildPlan(edits, List.of(), summary, terrain, unchanged);
    }
}
