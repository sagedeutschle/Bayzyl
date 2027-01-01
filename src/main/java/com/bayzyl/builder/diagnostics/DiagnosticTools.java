package com.bayzyl.builder.diagnostics;

import com.bayzyl.ChatOutput;
import com.bayzyl.Selection;
import com.bayzyl.planning.diagnostics.DiagnosticRequest;
import com.bayzyl.planning.diagnostics.Survey;
import com.bayzyl.planning.diagnostics.Survey.*;

import org.bukkit.Location;
import org.bukkit.Material;
import org.bukkit.Particle;
import org.bukkit.Tag;
import org.bukkit.World;
import org.bukkit.block.Block;
import org.bukkit.block.BlockFace;
import org.bukkit.block.data.*;
import org.bukkit.block.data.type.*;
import org.bukkit.entity.Player;

import java.util.List;
import java.util.Locale;

public final class DiagnosticTools {
    private DiagnosticTools() {}

    public static boolean run(String name, Player player, Selection selection, String[] args) {
        try {
            if (selection == null
                    || !selection.isComplete()
                    || !player.getWorld().equals(selection.getPos1().getWorld()))
                throw new IllegalArgumentException(
                        "Select both corners in your current world with /pos1 and /pos2.");
            World world = player.getWorld();
            Bounds area =
                    new Bounds(
                            new Point(
                                    selection.getMinX(), selection.getMinY(), selection.getMinZ()),
                            new Point(
                                    selection.getMaxX(), selection.getMaxY(), selection.getMaxZ()));
            Bounds context = area.context(name, world.getMinHeight(), world.getMaxHeight() - 1);
            for (int x = context.min().x() >> 4; x <= context.max().x() >> 4; x++)
                for (int z = context.min().z() >> 4; z <= context.max().z() >> 4; z++)
                    if (!world.isChunkLoaded(x, z))
                        throw new IllegalArgumentException(
                                "Load the full selection and its context before running the test.");
            Survey survey =
                    new Survey(
                            area, context, p -> cell(name, world.getBlockAt(p.x(), p.y(), p.z())));
            Location loc = player.getLocation();
            Point feet = new Point(loc.getBlockX(), loc.getBlockY(), loc.getBlockZ());
            Result result =
                    DiagnosticRequest.run(
                            name,
                            survey,
                            args,
                            feet,
                            () -> {
                                Location eye = player.getEyeLocation();
                                org.bukkit.util.Vector aim = eye.getDirection();
                                int distance =
                                        Survey.lookDistance(
                                                eye.getX(),
                                                eye.getZ(),
                                                aim.getX(),
                                                aim.getZ(),
                                                world::isChunkLoaded);
                                if (distance == 0) return null;
                                Block b = player.getTargetBlockExact(distance);
                                return b == null ? null : new Point(b.getX(), b.getY(), b.getZ());
                            });
            for (String line : result.lines()) ChatOutput.send(player, line);
            for (Point p : result.markers())
                player.spawnParticle(
                        Particle.END_ROD,
                        p.x() + .5,
                        p.y() + .55,
                        p.z() + .5,
                        2,
                        .09,
                        .1,
                        .09,
                        .001);
        } catch (IllegalArgumentException e) {
            ChatOutput.send(player, e.getMessage());
        }
        return true;
    }

    public static List<String> suggest(String name, String[] args) {
        return DiagnosticRequest.suggest(name, args);
    }

    private static Cell cell(String name, Block b) {
        BlockData data = b.getBlockData();
        Material material = b.getType();
        String id = material.name().toLowerCase(Locale.ROOT);
        if (name.equals("vibrationmap")) {
            int radius = 0, filter = 0;
            boolean ready = true;
            if (data instanceof SculkSensor sensor) {
                radius = 8;
                ready = sensor.getPhase() == SculkSensor.Phase.INACTIVE;
                if (data instanceof CalibratedSculkSensor calibrated) {
                    radius = 16;
                    BlockFace input = calibrated.getFacing().getOppositeFace();
                    filter = inputPower(b.getRelative(input), input);
                }
            }
            return Cell.acoustic(
                    id,
                    Tag.DAMPENS_VIBRATIONS.isTagged(material),
                    Tag.OCCLUDES_VIBRATION_SIGNALS.isTagged(material),
                    radius,
                    filter,
                    ready);
        }
        List<Box> boxes =
                b.getCollisionShape().getBoundingBoxes().stream()
                        .map(
                                v ->
                                        new Box(
                                                v.getMinX(),
                                                v.getMinY(),
                                                v.getMinZ(),
                                                v.getMaxX(),
                                                v.getMaxY(),
                                                v.getMaxZ()))
                        .toList();
        boolean waterlogged = data instanceof Waterlogged w && w.isWaterlogged();
        Flow flow = DiagnosticRequest.flow(id, boxes, waterlogged);
        int strength = 0;
        if (material == Material.WATER && data instanceof Levelled level) {
            int depth = level.getLevel();
            strength = depth >= 8 ? 8 : 8 - depth;
        }
        boolean door = data instanceof Door d && !d.isOpen() && material != Material.IRON_DOOR;
        return Cell.terrain(
                id, boxes, door, DiagnosticRequest.hazard(id) || waterlogged, flow, strength);
    }

    private static int inputPower(Block source, BlockFace sensorToSource) {
        BlockData state = source.getBlockData();
        Material type = source.getType();
        if (type.isAir()) return 0;
        if (type == Material.REDSTONE_BLOCK) return 15;
        if (state instanceof RedstoneWire wire) {
            return wire.getFace(sensorToSource.getOppositeFace()) == RedstoneWire.Connection.NONE
                    ? 0
                    : wire.getPower();
        }
        if (state instanceof Repeater r)
            return r.isPowered() && r.getFacing() == sensorToSource ? 15 : 0;
        if (state instanceof Comparator cmp)
            return cmp.isPowered() && cmp.getFacing() == sensorToSource ? -1 : 0;
        if (state instanceof DaylightDetector light) return light.getPower();
        if (state instanceof AnaloguePowerable analog && type.name().endsWith("PRESSURE_PLATE"))
            return analog.getPower();
        if (state instanceof Powerable p
                && (type == Material.LEVER
                        || type.name().endsWith("BUTTON")
                        || type.name().endsWith("PRESSURE_PLATE"))) return p.isPowered() ? 15 : 0;
        // Bukkit exposes neither the directional comparator block-entity output nor a general
        // directional analog getter.
        return -1;
    }
}
