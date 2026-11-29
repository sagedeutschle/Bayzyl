package com.bayzyl.fabric;

import com.bayzyl.redstone.*;
import com.mojang.brigadier.exceptions.CommandSyntaxException;
import net.minecraft.core.BlockPos;
import net.minecraft.core.Direction;
import net.minecraft.core.registries.BuiltInRegistries;
import net.minecraft.server.level.ServerLevel;
import net.minecraft.world.entity.decoration.ItemFrame;
import net.minecraft.world.level.block.Block;
import net.minecraft.world.level.block.Blocks;
import net.minecraft.world.level.block.RedstoneWireBlock;
import net.minecraft.world.level.block.state.BlockState;
import net.minecraft.world.level.block.state.properties.BlockStateProperties;
import net.minecraft.world.phys.AABB;

import java.util.EnumMap;
import java.util.HashSet;
import java.util.Set;

final class FabricAuditCapture {
    private static final int READ_LIMIT = 131072;
    private static final Set<String> SOURCES = Set.of("lever", "redstone_block", "tripwire_hook", "detector_rail", "lightning_rod");
    private static final Set<String> ANALOG = Set.of("daylight_detector", "target", "sculk_sensor", "calibrated_sculk_sensor",
            "light_weighted_pressure_plate", "heavy_weighted_pressure_plate", "trapped_chest");
    private static final Set<String> PISTON_LIKE = Set.of("piston", "sticky_piston", "dispenser", "dropper");
    private static final Set<String> RECEIVERS = Set.of("note_block", "tnt", "powered_rail", "activator_rail", "bell",
            "hopper", "crafter", "command_block", "chain_command_block", "repeating_command_block");

    static RedstoneAuditSnapshot capture(ServerLevel level, Region area) throws CommandSyntaxException {
        int halo = RedstoneAuditSnapshot.HALO;
        BlockPos min = area.min(), max = area.max();
        var context = new Region(new BlockPos(min.getX() - halo, Math.max(level.getMinY(), min.getY() - halo), min.getZ() - halo),
                new BlockPos(max.getX() + halo, Math.min(level.getMaxY(), max.getY() + halo), max.getZ() + halo));
        context.requireAvailable(level, READ_LIMIT);
        var frames = new HashSet<BlockPos>();
        for (ItemFrame frame : level.getEntitiesOfClass(ItemFrame.class, AABB.encapsulatingFullBlocks(context.min(), context.max()))) {
            frames.add(frame.blockPosition());
        }
        var builder = RedstoneAuditSnapshot.builder(asAudit(min), asAudit(max));
        for (BlockPos pos : context.blocks()) {
            AuditCell cell = classify(level, pos, level.getBlockState(pos));
            if (frames.contains(pos) && !cell.readable()) {
                cell = cell.isEmpty() ? AuditCell.readableBlock(false) : cell.asReadable();
            }
            if (!cell.isEmpty()) builder.put(asAudit(pos), cell);
        }
        return builder.build();
    }

    private static AuditPosition asAudit(BlockPos pos) {
        return new AuditPosition(pos.getX(), pos.getY(), pos.getZ());
    }

    private static AuditCell classify(ServerLevel level, BlockPos pos, BlockState state) {
        if (state.isAir()) return AuditCell.EMPTY;
        Block block = state.getBlock();
        if (block == Blocks.REDSTONE_WIRE) {
            var links = new EnumMap<Side, AuditCell.WireLink>(Side.class);
            for (var entry : RedstoneWireBlock.PROPERTY_BY_DIRECTION.entrySet()) {
                links.put(side(entry.getKey()), AuditCell.WireLink.valueOf(state.getValue(entry.getValue()).name()));
            }
            return AuditCell.dust(links);
        }
        if (block == Blocks.REPEATER) return AuditCell.repeater(side(state.getValue(BlockStateProperties.HORIZONTAL_FACING)));
        if (block == Blocks.COMPARATOR) return AuditCell.comparator(side(state.getValue(BlockStateProperties.HORIZONTAL_FACING)));
        if (block == Blocks.OBSERVER) return AuditCell.observer(side(state.getValue(BlockStateProperties.FACING)));
        if (block == Blocks.REDSTONE_WALL_TORCH) return AuditCell.wallTorch(side(state.getValue(BlockStateProperties.HORIZONTAL_FACING)));
        if (block == Blocks.REDSTONE_TORCH) return AuditCell.torch();
        if (block == Blocks.REDSTONE_LAMP) return AuditCell.lamp();
        String id = BuiltInRegistries.BLOCK.getKey(block).getPath();
        boolean analog = ANALOG.contains(id);
        boolean source = SOURCES.contains(id) || id.endsWith("_lightning_rod") || id.endsWith("_button") || (id.endsWith("_pressure_plate") && !analog);
        boolean piston = PISTON_LIKE.contains(id);
        boolean receiver = block instanceof net.minecraft.world.level.block.ShelfBlock || piston || RECEIVERS.contains(id) || id.endsWith("_door") || id.endsWith("_trapdoor")
                || id.endsWith("_fence_gate") || id.endsWith("copper_bulb");
        boolean conductor = (state.isRedstoneConductor(level, pos) && !source && !piston) || block == Blocks.TARGET;
        return AuditCell.blockWith(conductor, source, analog, receiver, piston, state.hasAnalogOutputSignal());
    }

    private static Side side(Direction direction) {
        return Side.valueOf(direction.name());
    }
}
