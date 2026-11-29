package com.bayzyl.fabric;

import com.mojang.brigadier.builder.ArgumentBuilder;
import com.mojang.brigadier.builder.LiteralArgumentBuilder;
import com.mojang.brigadier.context.CommandContext;
import com.mojang.brigadier.exceptions.CommandSyntaxException;
import net.minecraft.commands.CommandBuildContext;
import net.minecraft.commands.CommandSourceStack;
import net.minecraft.commands.arguments.blocks.BlockStateArgument;
import net.minecraft.commands.arguments.coordinates.BlockPosArgument;
import net.minecraft.core.BlockPos;
import net.minecraft.world.phys.BlockHitResult;
import net.minecraft.world.phys.HitResult;

import static com.mojang.brigadier.arguments.IntegerArgumentType.*;
import static net.minecraft.commands.Commands.*;

final class ShapeCommands {
    enum Kind { SPHERE, DOME, BOWL, CYL, PYRAMID }

    record Geometry(Kind kind, boolean hollow, int radius, int height, BlockPos anchor) {
        Region bounds() {
            int low = switch (kind) { case SPHERE, BOWL -> -radius; default -> 0; };
            int high = switch (kind) { case BOWL -> 0; case CYL -> height - 1; default -> radius; };
            return new Region(anchor.offset(-radius, low, -radius), anchor.offset(radius, high, radius));
        }

        boolean contains(BlockPos pos) {
            int dx = Math.abs(pos.getX() - anchor.getX()), dz = Math.abs(pos.getZ() - anchor.getZ());
            int dy = pos.getY() - anchor.getY();
            if (kind == Kind.PYRAMID) {
                int edge = radius - dy;
                int distance = Math.max(dx, dz);
                return hollow ? distance == edge : distance <= edge;
            }
            int distance = dx * dx + dz * dz;
            if (kind != Kind.CYL) distance += dy * dy;
            double outer = radius + 0.5, inner = radius - 0.5;
            return distance <= outer * outer && (!hollow || distance > inner * inner);
        }
    }

    static LiteralArgumentBuilder<CommandSourceStack> tree(String name, Kind kind, boolean hollow, CommandBuildContext registry) {
        var radius = argument("radius", integer(1, 128));
        anchors(radius, kind, hollow, false);
        if (kind == Kind.CYL) {
            var height = argument("height", integer(1, 256));
            anchors(height, kind, hollow, true);
            radius.then(height);
        }
        return literal(name).then(argument("block", BlockStateArgument.block(registry)).then(radius));
    }

    private static <T extends ArgumentBuilder<CommandSourceStack,T>> void anchors(T node, Kind kind, boolean hollow, boolean withHeight) {
        BayzylFabric.confirmable(node, (ctx, confirm) -> place(ctx, kind, hollow, withHeight, "player", confirm));
        for (String anchor : new String[]{"player", "target", "eyes", "selection-center"}) {
            node.then(BayzylFabric.confirmable(literal("at:" + anchor), (ctx, confirm) -> place(ctx, kind, hollow, withHeight, anchor, confirm)));
        }
        node.then(literal("at").then(BayzylFabric.confirmable(argument("center", BlockPosArgument.blockPos()),
                (ctx, confirm) -> place(ctx, kind, hollow, withHeight, "coordinates", confirm))));
    }

    private static int place(CommandContext<CommandSourceStack> ctx, Kind kind, boolean hollow, boolean withHeight, String anchor, boolean confirm)
            throws CommandSyntaxException {
        var src = ctx.getSource();
        BuilderSession session = BayzylFabric.session(src);
        BlockPos center = switch (anchor) {
            case "coordinates" -> BlockPosArgument.getLoadedBlockPos(ctx, "center");
            case "selection-center" -> {
                Region region = session.selection(src.getLevel());
                yield new BlockPos((region.min().getX() + region.max().getX()) / 2,
                        (region.min().getY() + region.max().getY()) / 2, (region.min().getZ() + region.max().getZ()) / 2);
            }
            case "eyes" -> BlockPos.containing(src.getPlayerOrException().getEyePosition());
            case "target" -> {
                HitResult hit = src.getPlayerOrException().pick(64, 1.0f, false);
                if (!(hit instanceof BlockHitResult blockHit) || hit.getType() != HitResult.Type.BLOCK) throw Region.error("Look at a block within 64 blocks.");
                yield blockHit.getBlockPos();
            }
            default -> BlockPos.containing(src.getPosition());
        };
        Geometry shape = new Geometry(kind, hollow, getInteger(ctx, "radius"), withHeight ? getInteger(ctx, "height") : 1, center);
        int changed = session.paint(src.getLevel(), shape.bounds(), Placement.from(ctx), shape::contains, s -> true, confirm);
        return BayzylFabric.say(src, "Changed " + changed + " blocks around " + center.toShortString() + ".");
    }
}
