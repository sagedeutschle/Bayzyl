package com.bayzyl.planning.diagnostics;

import com.bayzyl.planning.diagnostics.Survey.*;

import java.util.*;
import java.util.function.Supplier;

public final class DiagnosticRequest {
    private static final List<String> MOBS =
            List.of("villager", "baby_villager", "player", "iron_golem");
    private static final List<String> WOOL = List.of("wool", "wool_slab", "wool_stairs");

    public static Flow flow(String id, List<Box> boxes, boolean waterlogged) {
        if (waterlogged) return Flow.UNKNOWN;
        return switch (id) {
            case "air", "cave_air", "void_air" -> Flow.DRY;
            case "water" -> Flow.WATER;
            default -> boxes.contains(Box.FULL) ? Flow.SOLID : Flow.UNKNOWN;
        };
    }

    public static boolean hazard(String id) {
        return switch (id) {
            case "water",
                            "lava",
                            "fire",
                            "soul_fire",
                            "magma_block",
                            "cactus",
                            "campfire",
                            "soul_campfire",
                            "sweet_berry_bush",
                            "powder_snow",
                            "cobweb" ->
                    true;
            default -> false;
        };
    }

    private DiagnosticRequest() {}

    public static Result run(
            String command, Survey s, String[] args, Point feet, Supplier<Point> target) {
        switch (command) {
            case "leaktest" -> {
                if (args.length != 0 && args.length != 3) throw usage(command);
                Point plug = args.length == 3 ? point(args, 0) : target.get();
                if (plug == null)
                    throw new IllegalArgumentException(
                            "Look at the temporary plug or specify its x y z.");
                return LeakTest.run(s, plug);
            }
            case "walktest" -> {
                if (args.length != 0 && args.length != 1 && args.length != 6 && args.length != 7)
                    throw usage(command);
                int start = args.length == 6 ? 0 : 1;
                String kind =
                        args.length == 0 || args.length == 6
                                ? "villager"
                                : args[0].toLowerCase(Locale.ROOT);
                if (!MOBS.contains(kind)) throw usage(command);
                return new WalkTest(s, WalkTest.Mob.valueOf(kind.toUpperCase(Locale.ROOT)))
                        .run(
                                args.length >= 6 ? point(args, start) : null,
                                args.length >= 6 ? point(args, start + 3) : null);
            }
            case "vibrationmap" -> {
                String event =
                        args.length == 0
                                ? "step"
                                : args[0].toLowerCase(Locale.ROOT).replaceFirst("^minecraft:", "");
                if (!VibrationMap.EVENTS.containsKey(event)) throw usage(command);
                Point origin = feet;
                int i = 1;
                if (args.length > 1 && !WOOL.contains(args[1])) {
                    origin = point(args, 1);
                    i = 4;
                }
                VibrationMap.Overlay overlay = null;
                if (i < args.length) {
                    if (args.length != i + 4 || !WOOL.contains(args[i])) throw usage(command);
                    overlay = new VibrationMap.Overlay(args[i], point(args, i + 1));
                }
                return VibrationMap.run(s, event, origin, overlay);
            }
            default -> throw usage(command);
        }
    }

    private static Point point(String[] args, int i) {
        if (i + 2 >= args.length)
            throw new IllegalArgumentException("Supply three integer block coordinates (x y z).");
        try {
            return new Point(
                    Integer.parseInt(args[i]),
                    Integer.parseInt(args[i + 1]),
                    Integer.parseInt(args[i + 2]));
        } catch (NumberFormatException e) {
            throw new IllegalArgumentException("Use integer block coordinates (x y z).");
        }
    }

    private static IllegalArgumentException usage(String cmd) {
        return new IllegalArgumentException(
                switch (cmd) {
                    case "leaktest" -> "/leaktest [plugX plugY plugZ]";
                    case "walktest" ->
                            "/walktest [villager|baby_villager|player|iron_golem] [startX startY"
                                + " startZ goalX goalY goalZ]";
                    default -> "/vibrationmap [event] [x y z] [wool|wool_slab|wool_stairs x y z]";
                });
    }

    public static List<String> suggest(String name, String[] args) {
        if (args.length == 0) return List.of();
        Collection<String> values = List.of();
        if (name.equals("walktest") && args.length == 1) values = MOBS;
        if (name.equals("vibrationmap")) {
            if (args.length == 1) values = VibrationMap.EVENTS.keySet();
            if (args.length == 2 || args.length == 5 && !WOOL.contains(args[1])) values = WOOL;
        }
        String prefix = args[args.length - 1].toLowerCase(Locale.ROOT);
        return values.stream().filter(x -> x.startsWith(prefix)).toList();
    }
}
