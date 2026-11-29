package com.bayzyl.builder.phases;

import com.bayzyl.Selection;
import com.bayzyl.planning.phases.PhasePlanner;
import com.bayzyl.planning.phases.PhasePlanner.*;
import com.bayzyl.planning.phases.PhaseView;

import org.bukkit.*;
import org.bukkit.block.Block;
import org.bukkit.block.BlockFace;
import org.bukkit.block.BlockSupport;
import org.bukkit.block.data.BlockData;
import org.bukkit.entity.Player;
import org.bukkit.plugin.java.JavaPlugin;
import org.bukkit.scheduler.BukkitRunnable;
import org.bukkit.scheduler.BukkitTask;

import java.util.*;

public final class PhaseTools {
    private static final Map<UUID, BukkitTask> MARKERS = new HashMap<>();
    private static final Particle.DustOptions COLOR = new Particle.DustOptions(Color.AQUA, 0.7f);

    public static boolean run(Player player, Selection selection, String[] args) {
        try {
            var request = PhaseView.parse(args);
            if (request.action().equals("help")) {
                player.sendMessage(PhaseView.HELP);
                return true;
            }
            if (request.action().equals("clear")) {
                clear(player.getUniqueId());
                player.sendMessage("Cleared your phase outline.");
                return true;
            }
            if (selection == null
                    || !selection.isComplete()
                    || !player.getWorld().equals(selection.getPos1().getWorld())) {
                throw new IllegalArgumentException(
                        "Set both selection corners in your current world first.");
            }
            if (selection.getVolume() > PhasePlanner.LIMIT)
                throw new IllegalArgumentException(
                        "Select at most " + PhasePlanner.LIMIT + " blocks.");
            World world = player.getWorld();
            Pos min = new Pos(selection.getMinX(), selection.getMinY(), selection.getMinZ());
            Pos max = new Pos(selection.getMaxX(), selection.getMaxY(), selection.getMaxZ());
            if (min.y() < world.getMinHeight()
                    || max.y() >= world.getMaxHeight()
                    || min.x() < -30_000_000
                    || min.z() < -30_000_000
                    || max.x() >= 30_000_000
                    || max.z() >= 30_000_000
                    || !world.getWorldBorder()
                            .isInside(new Location(world, min.x() + 0.5, min.y(), min.z() + 0.5))
                    || !world.getWorldBorder()
                            .isInside(new Location(world, max.x() + 0.5, max.y(), max.z() + 0.5))) {
                throw new IllegalArgumentException(
                        "The selection extends beyond this world's build bounds.");
            }
            // Verify the read-only border before Block#getBlockData or any neighbor-dependent state
            // test.
            for (int cx = (min.x() - 1) >> 4; cx <= (max.x() + 1) >> 4; cx++)
                for (int cz = (min.z() - 1) >> 4; cz <= (max.z() + 1) >> 4; cz++) {
                    if (!world.isChunkLoaded(cx, cz))
                        throw new IllegalArgumentException(
                                "Load the selection and its one-block support border first.");
                }
            Map<Pos, Cell> selected = new HashMap<>();
            for (int x = min.x(); x <= max.x(); x++)
                for (int y = min.y(); y <= max.y(); y++)
                    for (int z = min.z(); z <= max.z(); z++) {
                        Pos pos = new Pos(x, y, z);
                        Cell cell = read(world, pos, true);
                        if (cell != null) selected.put(pos, cell);
                    }
            Map<Pos, Optional<Cell>> exterior = new HashMap<>();
            var plan =
                    PhasePlanner.plan(
                            selected,
                            p -> {
                                if (p.x() >= min.x()
                                        && p.x() <= max.x()
                                        && p.y() >= min.y()
                                        && p.y() <= max.y()
                                        && p.z() >= min.z()
                                        && p.z() <= max.z()) return null;
                                return exterior.computeIfAbsent(
                                                p, k -> Optional.ofNullable(read(world, k, false)))
                                        .orElse(null);
                            });
            PhaseView.render(
                    plan,
                    min,
                    request,
                    new PhaseView.Output() {
                        public void line(String message) {
                            player.sendMessage(message);
                        }

                        public void outline(List<PhaseView.Point> points) {
                            mark(player, world, points);
                        }
                    });
        } catch (IllegalArgumentException error) {
            player.sendMessage(error.getMessage());
        }
        return true;
    }

    public static List<String> suggest(String[] args) {
        return PhaseView.suggest(args);
    }

    private static Cell read(World world, Pos p, boolean selected) {
        if (p.y() < world.getMinHeight() || p.y() >= world.getMaxHeight()) return null;
        Block block = world.getBlockAt(p.x(), p.y(), p.z());
        Material type = block.getType();
        if (type.isAir()) return null;
        BlockData data = block.getBlockData();
        int sturdy = 0;
        for (Face d : Face.values())
            if (data.isFaceSturdy(BlockFace.valueOf(d.name()), BlockSupport.CENTER))
                sturdy |= d.bit();
        Map<String, String> state = new HashMap<>();
        String text = data.getAsString();
        int start = text.indexOf('[');
        if (start >= 0)
            for (String pair : text.substring(start + 1, text.length() - 1).split(",")) {
                int sep = pair.indexOf('=');
                if (sep > 0) state.put(pair.substring(0, sep), pair.substring(sep + 1));
            }
        Material item = data.getPlacementMaterial();
        return new Cell(
                type.getKey().toString(),
                item == null || !item.isItem() ? null : item.getKey().toString(),
                state,
                type.hasGravity(),
                !block.getCollisionShape().getBoundingBoxes().isEmpty(),
                !selected || data.isSupported(block),
                sturdy);
    }

    private static void clear(UUID id) {
        BukkitTask old = MARKERS.remove(id);
        if (old != null) old.cancel();
    }

    private static void mark(Player player, World world, List<PhaseView.Point> points) {
        for (var p : points)
            if (p.y() < world.getMinHeight()
                    || p.y() >= world.getMaxHeight()
                    || !world.getWorldBorder().isInside(new Location(world, p.x(), p.y(), p.z()))) {
                throw new IllegalArgumentException(
                        "That outline extends beyond the world's build bounds.");
            }
        UUID id = player.getUniqueId();
        clear(id);
        var task =
                new BukkitRunnable() {
                    int pulses = 0;

                    public void run() {
                        if (!player.isOnline()
                                || !player.getWorld().equals(world)
                                || pulses++ >= 20) {
                            clear(id);
                            return;
                        }
                        for (var p : points)
                            player.spawnParticle(
                                    Particle.DUST, p.x(), p.y(), p.z(), 1, 0, 0, 0, 0, COLOR);
                    }
                };
        MARKERS.put(
                id, task.runTaskTimer(JavaPlugin.getProvidingPlugin(PhaseTools.class), 0L, 20L));
    }

    private PhaseTools() {}
}
