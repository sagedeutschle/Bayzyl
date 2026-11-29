package com.bayzyl.planning.diagnostics;

import com.bayzyl.planning.diagnostics.Survey.*;

import java.util.*;

final class VibrationMap {
    // Vanilla 26.3 VibrationSystem frequencies; resonance events encode their own level.
    private static final String[] GROUPS = {
        "step swim flap",
        "projectile_land hit_ground splash bounce",
        "item_interact_finish projectile_shoot instrument_play",
        "entity_action elytra_glide unequip",
        "entity_dismount equip",
        "entity_interact shear entity_mount",
        "entity_damage",
        "drink eat",
        "container_close block_close block_deactivate block_detach",
        "container_open block_open block_activate block_attach prime_fuse note_block_play",
        "block_change",
        "block_destroy fluid_pickup",
        "block_place fluid_place",
        "entity_place lightning_strike teleport",
        "entity_die explode"
    };
    static final Map<String, Integer> EVENTS;

    static {
        Map<String, Integer> values = new TreeMap<>();
        for (int n = 0; n < GROUPS.length; n++) {
            for (String id : GROUPS[n].split(" ")) values.put(id, n + 1);
            values.put("resonate_" + (n + 1), n + 1);
        }
        EVENTS = Collections.unmodifiableMap(values);
    }

    record Overlay(String kind, Point position) {}

    private record Reception(String status, List<Point> ray) {}

    static Result run(Survey s, String event, Point origin, Overlay overlay) {
        s.requireSelected(origin);
        if (overlay != null) {
            s.requireSelected(overlay.position);
            if (s.at(overlay.position).radius() > 0)
                throw new IllegalArgumentException("Place the wool preview beside the sensor.");
        }
        int frequency = EVENTS.get(event);
        List<Point> sensors = new ArrayList<>();
        for (int x = s.area.min().x(); x <= s.area.max().x(); x++)
            for (int y = s.area.min().y(); y <= s.area.max().y(); y++)
                for (int z = s.area.min().z(); z <= s.area.max().z(); z++) {
                    Point p = new Point(x, y, z);
                    if (s.at(p).radius() > 0) sensors.add(p);
                }
        sensors.sort(Comparator.comparingDouble(origin::distanceSquared));
        List<String> lines = new ArrayList<>();
        List<Point> marks = new ArrayList<>(List.of(origin));
        lines.add(
                "Sample "
                        + event
                        + " at "
                        + origin
                        + ", frequency "
                        + frequency
                        + ". Selected sensors: "
                        + sensors.size()
                        + ".");
        if (overlay != null) {
            lines.add("Preview " + overlay.kind + " at " + overlay.position + ".");
            marks.add(overlay.position);
        }
        for (int i = 0; i < Math.min(12, sensors.size()); i++) {
            Point p = sensors.get(i);
            Reception actual = receive(s, event, frequency, origin, p, null);
            Reception preview =
                    overlay == null ? actual : receive(s, event, frequency, origin, p, overlay);
            lines.add(
                    p
                            + " ("
                            + s.at(p).radius()
                            + "-block range): "
                            + actual.status
                            + (overlay == null
                                    ? ""
                                    : "; with " + overlay.kind + ": " + preview.status)
                            + ".");
            marks.addAll(preview.ray);
            marks.add(p);
        }
        if (sensors.size() > 12)
            lines.add(
                    "Showing the nearest 12 sensors. Narrow the selection to inspect the others.");
        if (!sensors.isEmpty())
            lines.add(
                    "Sample assumes a non-sneaking source and the captured sensor phase. In-flight"
                        + " events can occupy a listener.");
        return new Result(lines, marks);
    }

    private static Reception receive(
            Survey s, String event, int freq, Point origin, Point sensor, Overlay wool) {
        Cell c = s.at(sensor);
        if (origin.distanceSquared(sensor) > c.radius() * c.radius())
            return silent("outside range");
        if (origin.equals(sensor) && (event.equals("block_place") || event.equals("block_destroy")))
            return silent("sensor ignores its own placement/removal");
        if (!c.ready()) return silent("sensor currently active or cooling down");
        boolean surfaceEvent = event.equals("step") || event.equals("hit_ground");
        if ((surfaceEvent || event.startsWith("block_")) && dampens(s, origin, wool)
                || surfaceEvent && dampens(s, origin.move(0, -1, 0), wool))
            return silent("source dampened by wool");
        if (c.filter() < 0) return silent("calibrated input strength unknown");
        if (c.filter() != 0 && c.filter() != freq) return silent("calibrated to " + c.filter());
        List<Point> last = List.of();
        for (int[] axis : OFFSETS) {
            List<Point> path = ray(origin, sensor, axis);
            Point blocker = null;
            for (Point p : path) {
                boolean blocked =
                        wool != null && wool.position.equals(p)
                                ? wool.kind.equals("wool")
                                : s.at(p).occludes();
                if (blocked) {
                    blocker = p;
                    break;
                }
            }
            if (blocker == null) return new Reception("heard", path);
            last = List.of(blocker);
        }
        return new Reception("occluded by wool at " + last.getFirst(), last);
    }

    private static boolean dampens(Survey s, Point p, Overlay wool) {
        Cell c = s.at(p);
        return wool != null && wool.position.equals(p) || c != null && c.dampens();
    }

    private static Reception silent(String reason) {
        return new Reception(reason, List.of());
    }

    private static final int[][] OFFSETS = {
        {-1, 0, 0}, {1, 0, 0}, {0, -1, 0}, {0, 1, 0}, {0, 0, -1}, {0, 0, 1}
    };

    /**
     * Voxel DDA from each of vanilla's six epsilon-offset origins; ties select Z, then Y, then X.
     */
    private static List<Point> ray(Point from, Point to, int[] offset) {
        int[] pos = {from.x(), from.y(), from.z()},
                end = {to.x(), to.y(), to.z()},
                step = new int[3];
        double[] cross = new double[3], delta = new double[3];
        for (int i = 0; i < 3; i++) {
            double start = pos[i] + .5 + offset[i] * 1e-5, direction = end[i] + .5 - start;
            step[i] = Double.compare(direction, 0);
            delta[i] = step[i] == 0 ? Double.POSITIVE_INFINITY : Math.abs(1 / direction);
            cross[i] =
                    step[i] == 0
                            ? Double.POSITIVE_INFINITY
                            : Math.abs((pos[i] + (step[i] > 0 ? 1 : 0) - start) / direction);
        }
        List<Point> path = new ArrayList<>();
        path.add(from);
        while (!Arrays.equals(pos, end)) {
            int i = cross[0] < cross[1] && cross[0] < cross[2] ? 0 : cross[1] < cross[2] ? 1 : 2;
            pos[i] += step[i];
            cross[i] += delta[i];
            path.add(new Point(pos[0], pos[1], pos[2]));
        }
        return path;
    }
}
