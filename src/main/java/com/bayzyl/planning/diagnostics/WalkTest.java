package com.bayzyl.planning.diagnostics;

import com.bayzyl.planning.diagnostics.Survey.*;

import java.util.*;

final class WalkTest {
    enum Mob {
        VILLAGER(.6, 1.95, true),
        BABY_VILLAGER(.3, .975, true),
        PLAYER(.6, 1.8, true),
        IRON_GOLEM(1.4, 2.7, false);
        final double width, height;
        final boolean opensDoors;

        Mob(double width, double height, boolean opensDoors) {
            this.width = width;
            this.height = height;
            this.opensDoors = opensDoors;
        }
    }

    private record Obstacle(Point at, String reason) {}

    private record Spot(double floor, Obstacle blocked) {}

    private record Node(Point at, int steps, double priority) {}

    private final Survey survey;
    private final Mob mob;
    private final Map<Point, Spot> spots = new HashMap<>();
    private static final int VISIT_LIMIT = 4096;
    private static final double EPS = .00001;

    WalkTest(Survey survey, Mob mob) {
        this.survey = survey;
        this.mob = mob;
    }

    Result run(Point from, Point to) {
        if (from == null) {
            from = corner(survey.area.min());
            to = corner(survey.area.max());
        }
        survey.requireSelected(from);
        survey.requireSelected(to);
        Spot start = spot(from);
        if (start.blocked != null)
            return Result.message("Start " + from + ". " + start.blocked.reason, start.blocked.at);
        PriorityQueue<Node> queue =
                new PriorityQueue<>(
                        Comparator.comparingDouble(Node::priority)
                                .thenComparingInt(n -> n.at.y())
                                .thenComparingInt(n -> n.at.x())
                                .thenComparingInt(n -> n.at.z()));
        Map<Point, Point> prev = new HashMap<>();
        Map<Point, Integer> steps = new HashMap<>();
        prev.put(from, null);
        steps.put(from, 0);
        queue.add(new Node(from, 0, 0));
        Point closest = from;
        Obstacle obstacle = null;
        Point obstructionApproach = from;
        double nearestObstruction = Double.POSITIVE_INFINITY;
        int examined = 0;
        while (!queue.isEmpty() && examined < VISIT_LIMIT) {
            Node node = queue.remove();
            Point p = node.at;
            if (node.steps != steps.get(p)) continue;
            examined++;
            if (p.equals(to)) {
                List<Point> path = Survey.path(prev, to);
                return new Result(
                        List.of(
                                "Ground route for "
                                        + name()
                                        + " from "
                                        + from
                                        + " to "
                                        + to
                                        + ": "
                                        + node.steps
                                        + " steps.",
                                "Preview checks body clearance, support, doors and steps. Mob goals"
                                        + " and moving entities can change actual travel."),
                        path);
            }
            if (p.distanceSquared(to) < closest.distanceSquared(to)) closest = p;
            for (int[] dir : Survey.SIDES) {
                for (int dy : LEVELS) {
                    Point next = p.move(dir[0], dy, dir[1]);
                    if (!survey.area.has(next)
                            || steps.getOrDefault(next, Integer.MAX_VALUE) <= node.steps + 1)
                        continue;
                    Spot destination = spot(next);
                    Obstacle problem = destination.blocked;
                    if (problem == null) {
                        double change = destination.floor - spot(p).floor;
                        if (change > 1 + EPS || change < -2 - EPS) continue;
                        double top = Math.max(destination.floor, spot(p).floor);
                        problem =
                                clearance(
                                        (p.x() + next.x() + 1) / 2.0,
                                        top,
                                        (p.z() + next.z() + 1) / 2.0);
                        if (problem == null && change > EPS)
                            problem = clearance(p.x() + .5, top, p.z() + .5);
                        if (problem == null && change < -EPS)
                            problem = clearance(next.x() + .5, top, next.z() + .5);
                    }
                    if (problem != null) {
                        double distance = next.distanceSquared(to);
                        if (dy == 0
                                && distance < p.distanceSquared(to)
                                && distance < nearestObstruction) {
                            nearestObstruction = distance;
                            obstacle = problem;
                            obstructionApproach = p;
                        }
                        continue;
                    }
                    steps.put(next, node.steps + 1);
                    prev.put(next, p);
                    double heuristic = Math.abs(next.x() - to.x()) + Math.abs(next.z() - to.z());
                    queue.add(new Node(next, node.steps + 1, node.steps + 1 + heuristic));
                }
            }
        }
        List<Point> path = Survey.path(prev, obstacle == null ? closest : obstructionApproach);
        List<String> lines = new ArrayList<>();
        if (!queue.isEmpty())
            lines.add(
                    "Route remains unknown after checking "
                            + VISIT_LIMIT
                            + " positions. Narrow the selection.");
        else
            lines.add(
                    "No ground route for "
                            + name()
                            + " within the selection. Closest reachable feet: "
                            + closest
                            + ".");
        if (obstacle != null) {
            lines.add("Obstruction near the goal at " + obstacle.at + ". " + obstacle.reason);
            path.add(obstacle.at);
        } else
            lines.add(
                    "Check the selection boundary. This model allows one-block climbs and two-block"
                            + " drops on a dry floor.");
        return new Result(lines, path);
    }

    private static final int[] LEVELS = {0, 1, -1, -2};

    private String name() {
        return mob.name().toLowerCase(Locale.ROOT);
    }

    private Point corner(Point p) {
        for (int y = survey.area.min().y(); y <= survey.area.max().y(); y++) {
            Point node = new Point(p.x(), y, p.z());
            if (spot(node).blocked == null) return node;
        }
        return new Point(p.x(), survey.area.min().y(), p.z());
    }

    private Spot spot(Point p) {
        return spots.computeIfAbsent(
                p,
                k -> {
                    // Feet coordinates use floor(y). A bottom slab or carpet can carry the feet
                    // inside this same block, while a full block supports them from below.
                    double local = centerSurface(survey.at(p));
                    double y = p.y();
                    if (local > EPS && local < 1 - EPS) {
                        y += local;
                    } else {
                        Point below = p.move(0, -1, 0);
                        if (Math.abs(centerSurface(survey.at(below)) - 1) > EPS) {
                            return new Spot(
                                    0,
                                    new Obstacle(
                                            below,
                                            "Missing or unsafe footing. Add a stable floor or a"
                                                + " step within one block."));
                        }
                    }
                    return new Spot(y, clearance(p.x() + .5, y, p.z() + .5));
                });
    }

    private static double centerSurface(Cell block) {
        if (block == null || block.hazard() || block.openableDoor()) return 0;
        double highest = 0;
        for (Box box : block.boxes()) {
            if (box.coversCenter()) highest = Math.max(highest, box.y1());
        }
        return highest;
    }

    private Obstacle clearance(double x, double y, double z) {
        double r = mob.width / 2, top = y + mob.height;
        for (int bx = (int) Math.floor(x - r + EPS); bx <= (int) Math.floor(x + r - EPS); bx++)
            for (int bz = (int) Math.floor(z - r + EPS); bz <= (int) Math.floor(z + r - EPS); bz++)
                for (int by = (int) Math.floor(y) - 1; by <= (int) Math.floor(top - EPS); by++) {
                    Point p = new Point(bx, by, bz);
                    Cell c = survey.at(p);
                    if (c == null)
                        return new Obstacle(p, "Clearance crosses the world or capture boundary.");
                    if (c.hazard() && by + 1 > y + EPS)
                        return new Obstacle(p, "Avoid " + c.id() + ". Add a dry, safe crossing.");
                    if (c.openableDoor() && mob.opensDoors) continue;
                    for (Box b : c.boxes()) {
                        if (x + r <= bx + b.x0() + EPS
                                || x - r >= bx + b.x1() - EPS
                                || z + r <= bz + b.z0() + EPS
                                || z - r >= bz + b.z1() - EPS
                                || top <= by + b.y0() + EPS
                                || y >= by + b.y1() - EPS) continue;
                        String remedy;
                        if (by >= y + 1) {
                            remedy = "Raise the ceiling for " + mob.height + " blocks of headroom.";
                        } else if (c.id().contains("door")) {
                            remedy = "Open the door or provide a clear bypass.";
                        } else {
                            remedy =
                                    "Clear the passage to fit a "
                                            + mob.width
                                            + "-block-wide body, or add a step.";
                        }
                        return new Obstacle(p, c.id() + " obstructs the route. " + remedy);
                    }
                }
        return null;
    }
}
