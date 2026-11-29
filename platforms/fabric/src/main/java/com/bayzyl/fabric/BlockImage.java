package com.bayzyl.fabric;

import com.mojang.brigadier.exceptions.CommandSyntaxException;
import net.minecraft.core.BlockPos;
import net.minecraft.nbt.CompoundTag;
import net.minecraft.server.level.ServerLevel;
import net.minecraft.util.ProblemReporter;
import net.minecraft.world.level.block.Block;
import net.minecraft.world.level.block.EntityBlock;
import net.minecraft.world.level.block.entity.BlockEntity;
import net.minecraft.world.level.block.state.BlockState;
import net.minecraft.world.level.storage.TagValueInput;

/** Position-free data lets clipboard contents move without overwriting a destination block entity's coordinates. */
record BlockImage(BlockState state, CompoundTag data) {
    static BlockImage read(ServerLevel level, BlockPos pos) throws CommandSyntaxException {
        BlockState state = level.getBlockState(pos);
        return capture(level, pos, state, state.hasBlockEntity() ? level.getBlockEntity(pos) : null);
    }

    static BlockImage blank(ServerLevel level, BlockPos pos, BlockState state) throws CommandSyntaxException {
        BlockEntity entity = state.getBlock() instanceof EntityBlock block ? block.newBlockEntity(pos, state) : null;
        return capture(level, pos, state, entity);
    }

    private static BlockImage capture(ServerLevel level, BlockPos pos, BlockState state, BlockEntity entity)
            throws CommandSyntaxException {
        if (entity == null && state.hasBlockEntity()) throw Region.error("Block data is unavailable at " + pos.toShortString() + ".");
        return new BlockImage(state, entity == null ? null : entity.saveWithoutMetadata(level.registryAccess()));
    }

    int bytes() { return data == null ? 0 : data.sizeInBytes(); }

    void write(ServerLevel level, BlockPos pos, boolean repair) throws CommandSyntaxException {
        // Batch edits place explicit block states like vanilla strict fill/clone. In particular,
        // replacing a chest must not spill cloned inventory items or destroy adjacent bed halves.
        int flags = repair ? Block.UPDATE_ALL : Block.UPDATE_CLIENTS | Block.UPDATE_SKIP_ALL_SIDEEFFECTS;
        if (level.getBlockState(pos) != state && !level.setBlock(pos, state, flags)) {
            throw Region.error("Could not write the block at " + pos.toShortString() + ".");
        }
        if (data != null) {
            BlockEntity entity = level.getBlockEntity(pos);
            if (entity == null) throw Region.error("Could not restore block data at " + pos.toShortString() + ".");
            entity.loadWithComponents(TagValueInput.create(ProblemReporter.DISCARDING, level.registryAccess(), data.copy()));
            entity.setChanged();
            level.sendBlockUpdated(pos, state, state, Block.UPDATE_CLIENTS);
        }
        if (repair) level.neighborChanged(pos, state.getBlock(), null);
    }
}
