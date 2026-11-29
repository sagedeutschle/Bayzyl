package com.bayzyl.fabric;

import static net.minecraft.commands.Commands.*;

import com.bayzyl.planning.*;
import com.bayzyl.planning.BuildPlan.*;
import com.mojang.brigadier.CommandDispatcher;
import com.mojang.brigadier.arguments.StringArgumentType;
import com.mojang.brigadier.builder.LiteralArgumentBuilder;
import com.mojang.brigadier.exceptions.CommandSyntaxException;

import net.minecraft.commands.CommandBuildContext;
import net.minecraft.commands.CommandSourceStack;
import net.minecraft.commands.arguments.blocks.BlockStateParser;
import net.minecraft.core.BlockPos;
import net.minecraft.core.particles.DustParticleOptions;
import net.minecraft.core.registries.BuiltInRegistries;
import net.minecraft.core.registries.Registries;
import net.minecraft.resources.Identifier;
import net.minecraft.server.level.ServerLevel;
import net.minecraft.server.level.ServerPlayer;
import net.minecraft.world.level.EmptyBlockGetter;
import net.minecraft.world.level.block.state.BlockState;
import net.minecraft.world.level.levelgen.Heightmap;

import java.util.*;

final class FabricRoadCommands {
    private static final Map<BuilderSession, PlanningSession> PLANS = new WeakHashMap<>();

    private FabricRoadCommands() {}

    static void register(
            CommandDispatcher<CommandSourceStack> dispatcher,
            LiteralArgumentBuilder<CommandSourceStack> root,
            CommandBuildContext registry) {
        for (String name : List.of("roadplan", "roadplanner", "refit")) {
            var tree = literal(name).executes(c -> run(c.getSource(), name, new String[0]));
            tree.then(
                    argument("options", StringArgumentType.greedyString())
                            .suggests(
                                    (ctx, builder) -> {
                                        String line = builder.getRemaining();
                                        String[] args = line.split("\\s+", -1);
                                        String prefix = args[args.length - 1];
                                        var tail =
                                                builder.createOffset(
                                                        builder.getStart()
                                                                + line.length()
                                                                - prefix.length());
                                        PlanningSession.suggestions(
                                                        name,
                                                        args,
                                                        text ->
                                                                BuiltInRegistries.BLOCK
                                                                        .keySet()
                                                                        .stream()
                                                                        .flatMap(
                                                                                id ->
                                                                                        "minecraft"
                                                                                                        .equals(
                                                                                                                id
                                                                                                                        .getNamespace())
                                                                                                ? java
                                                                                                        .util
                                                                                                        .stream
                                                                                                        .Stream
                                                                                                        .of(
                                                                                                                id
                                                                                                                        .getPath(),
                                                                                                                id
                                                                                                                        .toString())
                                                                                                : java
                                                                                                        .util
                                                                                                        .stream
                                                                                                        .Stream
                                                                                                        .of(
                                                                                                                id
                                                                                                                        .toString()))
                                                                        .filter(
                                                                                s ->
                                                                                        s
                                                                                                .startsWith(
                                                                                                        text))
                                                                        .sorted()
                                                                        .limit(100)
                                                                        .toList())
                                                .forEach(tail::suggest);
                                        return tail.buildFuture();
                                    })
                            .executes(
                                    ctx ->
                                            run(
                                                    ctx.getSource(),
                                                    name,
                                                    StringArgumentType.getString(ctx, "options")
                                                            .trim()
                                                            .split("\\s+"))));
            BayzylFabric.add(dispatcher, root, tree);
        }
    }

    private static int run(CommandSourceStack source, String name, String[] args)
            throws CommandSyntaxException {
        var session = BayzylFabric.session(source);
        var view = new View(source, session);
        try {
            var lines =
                    PLANS.computeIfAbsent(session, ignored -> new PlanningSession())
                            .run(name, view, args);
            for (String line : lines) BayzylFabric.say(source, line);
            return 1;
        } catch (IllegalArgumentException failure) {
            throw Region.error(failure.getMessage());
        }
    }

    private static final class View implements PlanningSession.Context {
        private final BuilderSession session;
        private final ServerLevel level;
        private final ServerPlayer player;
        private final Map<String, BlockState> states = new HashMap<>();

        View(CommandSourceStack src, BuilderSession session) {
            this.session = session;
            level = src.getLevel();
            player = src.getPlayer();
        }

        public String dimension() {
            return level.dimension().identifier().toString();
        }

        private Pos corner(boolean first) {
            try {
                BlockPos p = session.corner(level, first);
                return new Pos(p.getX(), p.getY(), p.getZ());
            } catch (CommandSyntaxException e) {
                throw new IllegalArgumentException(e.getRawMessage().getString());
            }
        }

        public Pos first() {
            return corner(true);
        }

        public Pos second() {
            return corner(false);
        }

        private BlockPos pos(Pos p) {
            BlockPos pos = new BlockPos(p.x(), p.y(), p.z());
            if (!level.isInWorldBounds(pos)
                    || !level.getWorldBorder().isWithinBounds(pos)
                    || !level.hasChunkAt(pos)) {
                throw new IllegalArgumentException(
                        "Load the area inside the world bounds at " + p + ".");
            }
            return pos;
        }

        public String read(Pos p) {
            return BlockStateParser.serialize(level.getBlockState(pos(p)));
        }

        public int ground(int x, int z) {
            pos(new Pos(x, level.getMinY(), z));
            return level.getHeight(Heightmap.Types.WORLD_SURFACE, x, z) - 1;
        }

        private BlockState state(String text) {
            return states.computeIfAbsent(
                    text,
                    s -> {
                        try {
                            return BlockStateParser.parseForBlock(
                                            level.registryAccess().lookupOrThrow(Registries.BLOCK),
                                            s,
                                            false)
                                    .blockState();
                        } catch (CommandSyntaxException e) {
                            throw new IllegalArgumentException(e.getRawMessage().getString());
                        }
                    });
        }

        public String defaultState(String id) {
            return BuiltInRegistries.BLOCK
                    .getOptional(Identifier.parse(id))
                    .filter(b -> b.isEnabled(level.enabledFeatures()))
                    .map(b -> BlockStateParser.serialize(b.defaultBlockState()))
                    .orElse(null);
        }

        public String parse(String text) {
            return BlockStateParser.serialize(state(text));
        }

        public boolean entity(String text) {
            return state(text).hasBlockEntity();
        }

        public boolean foundation(String text) {
            return state(text).isCollisionShapeFullBlock(EmptyBlockGetter.INSTANCE, BlockPos.ZERO);
        }

        public boolean writable(Pos p, String before) {
            return state(before).getDestroySpeed(level, pos(p)) >= 0;
        }

        public void show(Edit edit) {
            if (player == null) return;
            int rgb =
                    switch (edit.kind()) {
                        case SURFACE -> 0xeeeeee;
                        case CUT -> 0xf54c49;
                        case FILL -> 0x42ca76;
                        case WALL -> 0xf4ab2b;
                        case REFIT -> 0x53c8e4;
                    };
            Pos p = edit.pos();
            level.sendParticles(
                    player,
                    new DustParticleOptions(rgb, 1.5f),
                    true,
                    false,
                    p.x() + 0.5,
                    p.y() + 0.85,
                    p.z() + 0.5,
                    3,
                    0.15,
                    0.15,
                    0.15,
                    0);
        }

        public void apply(BuildPlan plan) {
            List<BuilderSession.Change> changes = new ArrayList<>();
            try {
                for (Edit e : plan.edits()) {
                    BlockPos p = pos(e.pos());
                    BlockImage old = BlockImage.read(level, p);
                    changes.add(
                            new BuilderSession.Change(
                                    p, old, new BlockImage(state(e.after()), old.data())));
                }
                session.applyPlan(level, changes);
            } catch (CommandSyntaxException e) {
                throw new IllegalArgumentException(e.getRawMessage().getString());
            }
        }
    }
}
