package com.bayzyl.fabric;

import static net.minecraft.commands.Commands.*;

import com.bayzyl.planning.phases.PhasePlanner;
import com.bayzyl.planning.phases.PhasePlanner.*;
import com.bayzyl.planning.phases.PhaseView;
import com.mojang.brigadier.CommandDispatcher;
import com.mojang.brigadier.arguments.StringArgumentType;
import com.mojang.brigadier.builder.LiteralArgumentBuilder;
import com.mojang.brigadier.exceptions.CommandSyntaxException;

import net.fabricmc.fabric.api.event.lifecycle.v1.ServerLifecycleEvents;
import net.fabricmc.fabric.api.event.lifecycle.v1.ServerTickEvents;
import net.minecraft.commands.CommandBuildContext;
import net.minecraft.commands.CommandSourceStack;
import net.minecraft.core.BlockPos;
import net.minecraft.core.Direction;
import net.minecraft.core.particles.DustParticleOptions;
import net.minecraft.core.registries.BuiltInRegistries;
import net.minecraft.network.chat.Component;
import net.minecraft.resources.ResourceKey;
import net.minecraft.server.level.ServerLevel;
import net.minecraft.server.level.ServerPlayer;
import net.minecraft.world.item.Items;
import net.minecraft.world.level.Level;
import net.minecraft.world.level.block.FallingBlock;
import net.minecraft.world.level.block.SupportType;
import net.minecraft.world.level.block.state.BlockState;
import net.minecraft.world.level.block.state.properties.Property;

import java.util.*;

final class FabricPhaseCommands {
    private record Mark(ResourceKey<Level> dimension, List<PhaseView.Point> points, int end) {}

    private static final Map<UUID, Mark> MARKERS = new HashMap<>();
    private static final DustParticleOptions COLOR = new DustParticleOptions(0x45f0df, 0.7f);
    private static boolean ticksRegistered;

    static void register(
            CommandDispatcher<CommandSourceStack> dispatcher,
            LiteralArgumentBuilder<CommandSourceStack> root,
            CommandBuildContext registry) {
        var command =
                literal("buildphases")
                        .requires(hasPermission(LEVEL_GAMEMASTERS))
                        .executes(ctx -> run(ctx.getSource(), new String[0]))
                        .then(
                                argument("options", StringArgumentType.greedyString())
                                        .suggests(
                                                (ctx, b) -> {
                                                    String[] args = b.getRemaining().split(" ", -1);
                                                    var last =
                                                            b.createOffset(
                                                                    b.getInput().lastIndexOf(' ')
                                                                            + 1);
                                                    PhaseView.suggest(args).forEach(last::suggest);
                                                    return last.buildFuture();
                                                })
                                        .executes(
                                                ctx ->
                                                        run(
                                                                ctx.getSource(),
                                                                StringArgumentType.getString(
                                                                                ctx, "options")
                                                                        .trim()
                                                                        .split("\\s+"))));
        root.then(command);
        if (dispatcher.getRoot().getChild("buildphases") == null) dispatcher.register(command);
        if (!ticksRegistered) {
            ticksRegistered = true;
            ServerTickEvents.END_SERVER_TICK.register(
                    server -> {
                        int tick = server.getTickCount();
                        if (tick % 20 != 0) return;
                        MARKERS.entrySet()
                                .removeIf(
                                        entry -> {
                                            Mark m = entry.getValue();
                                            ServerPlayer player =
                                                    server.getPlayerList()
                                                            .getPlayer(entry.getKey());
                                            if (player == null
                                                    || player.level().dimension() != m.dimension
                                                    || tick >= m.end) return true;
                                            pulse(player, m.points);
                                            return false;
                                        });
                    });
            ServerLifecycleEvents.SERVER_STOPPED.register(server -> MARKERS.clear());
        }
    }

    private static int run(CommandSourceStack src, String[] args) throws CommandSyntaxException {
        try {
            var request = PhaseView.parse(args);
            if (request.action().equals("help")) return BayzylFabric.say(src, PhaseView.HELP);
            if (request.action().equals("clear")) {
                if (src.getPlayer() != null) MARKERS.remove(src.getPlayer().getUUID());
                return BayzylFabric.say(src, "Cleared your phase outline.");
            }
            ServerLevel level = src.getLevel();
            Region area = BayzylFabric.session(src).selection(level);
            area.requireAvailable(level, PhasePlanner.LIMIT);
            BlockPos low = area.min().offset(-1, 0, -1), high = area.max().offset(1, 0, 1);
            if (!level.hasChunksAt(low, high))
                throw Region.error("Load the selection and its one-block support border first.");
            Map<Pos, Cell> selected = new HashMap<>();
            for (BlockPos pos : area.blocks()) {
                Cell c = read(level, pos, true);
                if (c != null) selected.put(asPos(pos), c);
            }
            Map<Pos, Optional<Cell>> exterior = new HashMap<>();
            var plan =
                    PhasePlanner.plan(
                            selected,
                            p -> {
                                if (p.x() >= area.min().getX()
                                        && p.x() <= area.max().getX()
                                        && p.y() >= area.min().getY()
                                        && p.y() <= area.max().getY()
                                        && p.z() >= area.min().getZ()
                                        && p.z() <= area.max().getZ()) return null;
                                return exterior.computeIfAbsent(
                                                p,
                                                k ->
                                                        Optional.ofNullable(
                                                                read(
                                                                        level,
                                                                        new BlockPos(
                                                                                k.x(), k.y(),
                                                                                k.z()),
                                                                        false)))
                                        .orElse(null);
                            });
            PhaseView.render(
                    plan,
                    asPos(area.min()),
                    request,
                    new PhaseView.Output() {
                        public void line(String message) {
                            src.sendSuccess(() -> Component.literal(message), false);
                        }

                        public void outline(List<PhaseView.Point> points) {
                            ServerPlayer player = src.getPlayer();
                            if (player == null) return;
                            for (var p : points)
                                if (p.y() < level.getMinY()
                                        || p.y() >= level.getMaxY() + 1
                                        || !level.getWorldBorder().isWithinBounds(p.x(), p.z()))
                                    throw new IllegalArgumentException(
                                            "That outline extends beyond the world's build"
                                                + " bounds.");
                            MARKERS.put(
                                    player.getUUID(),
                                    new Mark(
                                            level.dimension(),
                                            points,
                                            src.getServer().getTickCount() + 400));
                            pulse(player, points);
                        }
                    });
            return 1;
        } catch (IllegalArgumentException error) {
            throw Region.error(error.getMessage());
        }
    }

    private static void pulse(ServerPlayer player, List<PhaseView.Point> points) {
        for (var p : points)
            player.level()
                    .sendParticles(player, COLOR, true, false, p.x(), p.y(), p.z(), 1, 0, 0, 0, 0);
    }

    private static Pos asPos(BlockPos p) {
        return new Pos(p.getX(), p.getY(), p.getZ());
    }

    private static <T extends Comparable<T>> String value(BlockState state, Property<T> p) {
        return p.getName(state.getValue(p));
    }

    private static Cell read(ServerLevel level, BlockPos p, boolean selected) {
        if (p.getY() < level.getMinY() || p.getY() > level.getMaxY()) return null;
        BlockState s = level.getBlockState(p);
        if (s.isAir()) return null;
        int sturdy = 0;
        for (Face f : Face.values())
            if (s.isFaceSturdy(level, p, Direction.valueOf(f.name()), SupportType.CENTER))
                sturdy |= f.bit();
        Map<String, String> attrs = new HashMap<>();
        for (Property<?> prop : s.getProperties()) attrs.put(prop.getName(), value(s, prop));
        var item = s.getBlock().asItem();
        return new Cell(
                BuiltInRegistries.BLOCK.getKey(s.getBlock()).toString(),
                item == Items.AIR ? null : BuiltInRegistries.ITEM.getKey(item).toString(),
                attrs,
                s.getBlock() instanceof FallingBlock,
                !s.getCollisionShape(level, p).isEmpty(),
                !selected || s.canSurvive(level, p),
                sturdy);
    }

    private FabricPhaseCommands() {}
}
