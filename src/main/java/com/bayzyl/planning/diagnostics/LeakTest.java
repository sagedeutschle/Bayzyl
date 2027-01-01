package com.bayzyl.planning.diagnostics;

import com.bayzyl.planning.diagnostics.Survey.*;

import java.util.*;

/** Possible water spread after opening a plug. Gravity first, seven horizontal levels per fall. */
final class LeakTest {
    private record State(Point point, int strength) {}

    static Result run(Survey s, Point plug) {
        s.requireSelected(plug);
        if (s.at(plug).flow() == Flow.DRY || s.at(plug).flow() == Flow.WATER)
            return Result.message(
                    "Choose a solid temporary plug. " + plug + " is already open or wet.", plug);
        int feed = 0;
        boolean incompleteFeed = false;
        for (int[] dir : new int[][] {{0, 1, 0}, {1, 0, 0}, {-1, 0, 0}, {0, 0, 1}, {0, 0, -1}}) {
            Point p = plug.move(dir[0], dir[1], dir[2]);
            Cell cell = s.at(p);
            if (cell == null || cell.flow() == Flow.UNKNOWN) incompleteFeed = true;
            else if (cell.flow() == Flow.WATER)
                feed = Math.max(feed, dir[1] == 1 ? 8 : cell.waterStrength() - 1);
        }
        if (feed <= 0)
            return Result.message(
                    incompleteFeed
                            ? "Water supply is unknown at "
                                    + plug
                                    + ". Include the adjacent blocks and inspect partial or"
                                    + " waterlogged blocks."
                            : "No adjacent water can enter the opened plug at " + plug + ".",
                    plug);
        Map<Point, Integer> strengths = new HashMap<>();
        Map<Point, Point> paths = new HashMap<>();
        ArrayDeque<State> queue = new ArrayDeque<>();
        strengths.put(plug, feed);
        queue.add(new State(plug, feed));
        Point edge = null, uncertain = null, farthest = plug;
        while (!queue.isEmpty()) {
            State node = queue.remove();
            Point p = node.point;
            if (node.strength != strengths.get(p)) continue;
            if (p.distanceSquared(plug) > farthest.distanceSquared(plug)) farthest = p;
            Point down = p.move(0, -1, 0);
            Cell below = s.at(down);
            if (below == null) {
                if (edge == null) edge = p;
                continue;
            }
            if (below.flow() == Flow.DRY) {
                offer(queue, strengths, paths, down, p, 8);
            } else {
                if (below.flow() == Flow.UNKNOWN && uncertain == null) uncertain = down;
                if (node.strength < 2) continue;
                for (int[] dir : Survey.SIDES) {
                    Point n = p.move(dir[0], 0, dir[1]);
                    Cell c = s.at(n);
                    if (c == null) {
                        if (edge == null) edge = p;
                    } else if (c.flow() == Flow.UNKNOWN) {
                        if (uncertain == null) uncertain = n;
                    } else if (c.flow() == Flow.DRY)
                        offer(queue, strengths, paths, n, p, node.strength - 1);
                }
            }
        }
        List<String> lines = new ArrayList<>();
        lines.add(
                "Opening "
                        + plug
                        + " can wet "
                        + strengths.size()
                        + " cells including the plug (static water spread).");
        Point end = edge != null ? edge : farthest;
        List<Point> trace = Survey.path(paths, end);
        if (edge != null)
            lines.add(
                    "First escape path reaches the selection edge at "
                            + edge
                            + ". Extend the selection to trace beyond it.");
        else lines.add("Farthest traced water is at " + farthest + ".");
        if (trace.size() > 1)
            lines.add(
                    "Keep the plug or inspect this first opening for a seal: "
                            + trace.get(1)
                            + ".");
        if (uncertain != null) {
            lines.add("Flow through " + s.at(uncertain).id() + " at " + uncertain + " is unknown.");
            trace.add(uncertain);
        }
        lines.add(
                "This preview models downward flow and lateral decay. Ticks, new sources and"
                        + " competing downhill branches can change the spread.");
        return new Result(lines, trace);
    }

    private static void offer(
            ArrayDeque<State> q,
            Map<Point, Integer> strengths,
            Map<Point, Point> paths,
            Point n,
            Point p,
            int strength) {
        Integer old = strengths.get(n);
        if (old != null && old >= strength) return;
        strengths.put(n, strength);
        if (old == null) paths.put(n, p);
        q.add(new State(n, strength));
    }
}
