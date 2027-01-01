package com.bayzyl.blender.geometry;

import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.function.Predicate;

/**
 * Turns and mirrors a single block state, written the way the game writes it:
 * {@code minecraft:oak_stairs[facing=north,half=bottom,shape=straight]}.
 *
 * <p>Working on the text keeps this free of any game classes, so the ghost and the placed blocks use the same rules.
 */
public final class StateTransform {
    /** Clockwise from above, so a quarter turn is one step along the list. */
    private static final List<String> COMPASS = List.of("north", "east", "south", "west");
    private static final List<String> FLAT_RAILS =
            List.of("north_south", "east_west", "south_east", "south_west", "north_west", "north_east");

    private StateTransform() {
    }

    /**
     * Mirrors the state, then turns it. Where the result is not a state the game has, such as a hopper pointing up,
     * the vertical mirror is dropped, and failing that the state is returned unchanged.
     */
    public static String apply(String state, int quarterTurns, boolean flipX, boolean flipY, boolean flipZ,
                               Predicate<String> exists) {
        int turns = Math.floorMod(quarterTurns, 4);
        int open = state.indexOf('[');
        if (open < 0 || !state.endsWith("]") || turns == 0 && !flipX && !flipY && !flipZ) {
            return state;
        }
        Map<String, String> properties = new LinkedHashMap<>();
        for (String pair : state.substring(open + 1, state.length() - 1).split(",")) {
            int equals = pair.indexOf('=');
            if (equals < 0) {
                return state;
            }
            properties.put(pair.substring(0, equals), pair.substring(equals + 1));
        }
        String name = state.substring(0, open);
        String result = write(name, transform(properties, turns, flipX, flipY, flipZ));
        if (result.equals(state) || exists.test(result)) {
            return result;
        }
        if (flipY) {
            result = write(name, transform(properties, turns, flipX, false, flipZ));
            if (exists.test(result)) {
                return result;
            }
        }
        return state;
    }

    private static Map<String, String> transform(Map<String, String> before, int turns, boolean flipX, boolean flipY,
                                                 boolean flipZ) {
        // Mirroring along both horizontal axes is half a turn, which keeps left and right as they were.
        boolean mirrored = flipX != flipZ;
        Map<String, String> after = new LinkedHashMap<>(before);
        for (Map.Entry<String, String> property : before.entrySet()) {
            String key = property.getKey();
            String value = property.getValue();
            switch (key) {
                case "facing" -> after.put(key, direction(value, turns, flipX, flipY, flipZ));
                case "axis" -> after.put(key, turns % 2 == 0 ? value : swap(value, "x", "z"));
                case "rotation" -> after.put(key, rotation(value, turns, flipX, flipZ));
                case "north", "east", "south", "west" -> {
                    String side = direction(key, turns, flipX, false, flipZ);
                    if (before.containsKey(side)) {
                        after.put(side, value);
                    }
                }
                case "up", "down" -> {
                    // Walls have an "up" that means their post. Only a block with both has a top and a bottom side.
                    if (flipY && before.containsKey("up") && before.containsKey("down")) {
                        after.put(swap(key, "up", "down"), value);
                    }
                }
                case "shape" -> after.put(key, shape(value, turns, flipX, flipZ, mirrored));
                case "half" -> after.put(key, flipY ? swap(swap(value, "top", "bottom"), "upper", "lower") : value);
                case "type" -> {
                    String type = flipY ? swap(value, "top", "bottom") : value;
                    after.put(key, mirrored ? swap(type, "left", "right") : type);
                }
                case "hinge", "side_chain" -> after.put(key, mirrored ? swap(value, "left", "right") : value);
                case "face", "attachment" -> after.put(key, flipY ? swap(value, "floor", "ceiling") : value);
                case "hanging" -> after.put(key, flipY ? swap(value, "true", "false") : value);
                case "vertical_direction" -> after.put(key, flipY ? swap(value, "up", "down") : value);
                case "orientation" -> after.put(key, orientation(value, turns, flipX, flipY, flipZ));
                default -> {
                    // Growth stages, power levels and the like do not depend on direction.
                }
            }
        }
        return after;
    }

    private static String direction(String value, int turns, boolean flipX, boolean flipY, boolean flipZ) {
        String mirrored = value;
        if (flipX) {
            mirrored = swap(mirrored, "east", "west");
        }
        if (flipZ) {
            mirrored = swap(mirrored, "north", "south");
        }
        if (flipY) {
            mirrored = swap(mirrored, "up", "down");
        }
        int heading = COMPASS.indexOf(mirrored);
        return heading < 0 ? mirrored : COMPASS.get((heading + turns) % 4);
    }

    /** Signs and skulls count sixteen steps clockwise from south. */
    private static String rotation(String value, int turns, boolean flipX, boolean flipZ) {
        int step;
        try {
            step = Integer.parseInt(value);
        } catch (NumberFormatException notACompassRotation) {
            return value;
        }
        if (flipX) {
            step = -step;
        }
        if (flipZ) {
            step = 8 - step;
        }
        return Integer.toString(Math.floorMod(step + turns * 4, 16));
    }

    private static String shape(String value, int turns, boolean flipX, boolean flipZ, boolean mirrored) {
        if (value.startsWith("ascending_")) {
            return "ascending_" + direction(value.substring("ascending_".length()), turns, flipX, false, flipZ);
        }
        if (FLAT_RAILS.contains(value)) {
            int middle = value.indexOf('_');
            String first = direction(value.substring(0, middle), turns, flipX, false, flipZ);
            String second = direction(value.substring(middle + 1), turns, flipX, false, flipZ);
            String joined = first + "_" + second;
            return FLAT_RAILS.contains(joined) ? joined : second + "_" + first;
        }
        if (mirrored && value.endsWith("_left")) {
            return value.substring(0, value.length() - "left".length()) + "right";
        }
        if (mirrored && value.endsWith("_right")) {
            return value.substring(0, value.length() - "right".length()) + "left";
        }
        return value;
    }

    /** Crafters and jigsaws name their front, then their top. A front facing sideways always has its top up. */
    private static String orientation(String value, int turns, boolean flipX, boolean flipY, boolean flipZ) {
        int middle = value.indexOf('_');
        if (middle < 0) {
            return value;
        }
        String front = direction(value.substring(0, middle), turns, flipX, flipY, flipZ);
        String top = direction(value.substring(middle + 1), turns, flipX, false, flipZ);
        return front + "_" + top;
    }

    private static String swap(String value, String one, String other) {
        if (value.equals(one)) {
            return other;
        }
        return value.equals(other) ? one : value;
    }

    private static String write(String name, Map<String, String> properties) {
        StringBuilder text = new StringBuilder(name).append('[');
        String separator = "";
        for (Map.Entry<String, String> property : properties.entrySet()) {
            text.append(separator).append(property.getKey()).append('=').append(property.getValue());
            separator = ",";
        }
        return text.append(']').toString();
    }
}
