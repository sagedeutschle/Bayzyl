package com.bayzyl.fabric;

import static com.mojang.brigadier.arguments.StringArgumentType.*;

import static net.minecraft.commands.Commands.*;

import com.bayzyl.planning.diagnostics.DiagnosticRequest;
import com.bayzyl.planning.diagnostics.Survey;
import com.bayzyl.planning.diagnostics.Survey.*;
import com.mojang.brigadier.CommandDispatcher;
import com.mojang.brigadier.builder.LiteralArgumentBuilder;
import com.mojang.brigadier.exceptions.CommandSyntaxException;

import net.minecraft.commands.CommandBuildContext;
import net.minecraft.commands.CommandSourceStack;
import net.minecraft.core.BlockPos;
import net.minecraft.core.Direction;
import net.minecraft.core.particles.ParticleTypes;
import net.minecraft.core.registries.BuiltInRegistries;
import net.minecraft.server.level.ServerLevel;
import net.minecraft.tags.BlockTags;
import net.minecraft.world.level.block.Blocks;
import net.minecraft.world.level.block.DoorBlock;
import net.minecraft.world.level.block.state.BlockState;
import net.minecraft.world.level.block.state.properties.BlockStateProperties;
import net.minecraft.world.level.block.state.properties.SculkSensorPhase;
import net.minecraft.world.phys.BlockHitResult;
import net.minecraft.world.phys.HitResult;

import java.util.List;

final class FabricDiagnosticCommands {
    static void register(
            CommandDispatcher<CommandSourceStack> dispatcher,
            LiteralArgumentBuilder<CommandSourceStack> root,
            CommandBuildContext registry) {
        for (String name : List.of("leaktest", "walktest", "vibrationmap")) {
            var tree =
                    literal(name)
                            .requires(hasPermission(LEVEL_GAMEMASTERS))
                            .executes(c -> run(name, c.getSource(), new String[0]))
                            .then(
                                    argument("options", greedyString())
                                            .suggests(
                                                    (c, b) -> {
                                                        String input = b.getRemaining();
                                                        String[] parts = input.split(" ", -1);
                                                        var last =
                                                                b.createOffset(
                                                                        b.getStart()
                                                                                + input.lastIndexOf(
                                                                                        ' ')
                                                                                + 1);
                                                        DiagnosticRequest.suggest(name, parts)
                                                                .forEach(last::suggest);
                                                        return last.buildFuture();
                                                    })
                                            .executes(
                                                    c ->
                                                            run(
                                                                    name,
                                                                    c.getSource(),
                                                                    getString(c, "options")
                                                                            .trim()
                                                                            .split("\\s+"))));
            root.then(tree);
            if (dispatcher.getRoot().getChild(name) == null) dispatcher.register(tree);
        }
    }

    private static int run(String name, CommandSourceStack src, String[] args)
            throws CommandSyntaxException {
        ServerLevel level = src.getLevel();
        Region region = BayzylFabric.session(src).selection(level);
        try {
            Bounds area = new Bounds(point(region.min()), point(region.max()));
            Bounds context = area.context(name, level.getMinY(), level.getMaxY());
            new Region(pos(context.min()), pos(context.max()))
                    .requireAvailable(level, Survey.READ_LIMIT);
            Survey survey = new Survey(area, context, p -> cell(name, level, pos(p)));
            Result result =
                    DiagnosticRequest.run(
                            name,
                            survey,
                            args,
                            point(BlockPos.containing(src.getPosition())),
                            () -> {
                                if (src.getPlayer() == null) return null;
                                var eye = src.getPlayer().getEyePosition();
                                var aim = src.getPlayer().getLookAngle();
                                int distance =
                                        Survey.lookDistance(
                                                eye.x, eye.z, aim.x, aim.z, level::hasChunk);
                                if (distance == 0) return null;
                                HitResult hit = src.getPlayer().pick(distance, 1, false);
                                return hit instanceof BlockHitResult b
                                                && hit.getType() == HitResult.Type.BLOCK
                                        ? point(b.getBlockPos())
                                        : null;
                            });
            result.lines().forEach(line -> BayzylFabric.say(src, line));
            if (src.getPlayer() != null)
                for (Point p : result.markers())
                    level.sendParticles(
                            src.getPlayer(),
                            ParticleTypes.END_ROD,
                            true,
                            false,
                            p.x() + .5,
                            p.y() + .55,
                            p.z() + .5,
                            2,
                            .09,
                            .1,
                            .09,
                            .001);
            return 1;
        } catch (IllegalArgumentException e) {
            throw Region.error(e.getMessage());
        }
    }

    private static Point point(BlockPos p) {
        return new Point(p.getX(), p.getY(), p.getZ());
    }

    private static BlockPos pos(Point p) {
        return new BlockPos(p.x(), p.y(), p.z());
    }

    private static Cell cell(String name, ServerLevel level, BlockPos p) {
        BlockState state = level.getBlockState(p);
        String id = BuiltInRegistries.BLOCK.getKey(state.getBlock()).getPath();
        if (name.equals("vibrationmap")) {
            int radius = 0, filter = 0;
            boolean ready = true;
            if (state.hasProperty(BlockStateProperties.SCULK_SENSOR_PHASE)) {
                radius = 8;
                ready =
                        state.getValue(BlockStateProperties.SCULK_SENSOR_PHASE)
                                == SculkSensorPhase.INACTIVE;
                if (state.is(Blocks.CALIBRATED_SCULK_SENSOR)) {
                    radius = 16;
                    Direction input =
                            state.getValue(BlockStateProperties.HORIZONTAL_FACING).getOpposite();
                    filter = level.getSignal(p.relative(input), input);
                }
            }
            return Cell.acoustic(
                    id,
                    state.is(BlockTags.DAMPENS_VIBRATIONS),
                    state.is(BlockTags.OCCLUDES_VIBRATION_SIGNALS),
                    radius,
                    filter,
                    ready);
        }
        List<Box> boxes =
                state.getCollisionShape(level, p).toAabbs().stream()
                        .map(b -> new Box(b.minX, b.minY, b.minZ, b.maxX, b.maxY, b.maxZ))
                        .toList();
        boolean waterlogged =
                !state.getFluidState().isEmpty()
                        && !state.is(Blocks.WATER)
                        && !state.is(Blocks.LAVA);
        Flow flow = DiagnosticRequest.flow(id, boxes, waterlogged);
        boolean door =
                state.getBlock() instanceof DoorBlock d
                        && d.type().canOpenByHand()
                        && !state.getValue(BlockStateProperties.OPEN);
        return Cell.terrain(
                id,
                boxes,
                door,
                DiagnosticRequest.hazard(id) || waterlogged,
                flow,
                state.is(Blocks.WATER) ? state.getFluidState().getAmount() : 0);
    }
}
