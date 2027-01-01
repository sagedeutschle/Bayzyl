package com.bayzyl.fabric;

import com.mojang.brigadier.context.CommandContext;
import com.mojang.brigadier.exceptions.CommandSyntaxException;
import net.minecraft.commands.CommandSourceStack;
import net.minecraft.commands.arguments.blocks.BlockStateArgument;
import net.minecraft.commands.arguments.blocks.BlockStateParser;
import net.minecraft.core.BlockPos;
import net.minecraft.core.registries.Registries;
import net.minecraft.nbt.CompoundTag;
import net.minecraft.server.level.ServerLevel;
import net.minecraft.util.ProblemReporter;
import net.minecraft.world.level.block.EntityBlock;
import net.minecraft.world.level.block.state.BlockState;
import net.minecraft.world.level.storage.TagValueInput;

/** The vanilla block-state argument keeps its parsed NBT private. Reparse only when the builder supplied NBT. */
record Placement(BlockState state, CompoundTag supplied) {
    static Placement from(CommandContext<CommandSourceStack> ctx) throws CommandSyntaxException {
        BlockState state = BlockStateArgument.getBlock(ctx, "block").getState();
        for (var node : ctx.getNodes()) {
            if (!node.getNode().getName().equals("block")) continue;
            String text = node.getRange().get(ctx.getInput());
            if (!text.contains("{")) break;
            var registry = ctx.getSource().getLevel().registryAccess().lookupOrThrow(Registries.BLOCK);
            var tag = BlockStateParser.parseForBlock(registry, text, true).nbt();
            if (!state.hasBlockEntity()) throw Region.error("This block has no block-entity data.");
            return new Placement(state, tag);
        }
        return new Placement(state, null);
    }

    BlockImage at(ServerLevel level, BlockPos pos, BlockImage before) throws CommandSyntaxException {
        BlockImage base = before.state().getBlock() == state.getBlock()
                ? new BlockImage(state, before.data()) : BlockImage.blank(level, pos, state);
        if (supplied == null) return base;
        var entity = ((EntityBlock) state.getBlock()).newBlockEntity(pos, state);
        if (entity == null) throw Region.error("Block data is unavailable at " + pos.toShortString() + ".");
        var merged = base.data().copy().merge(supplied);
        entity.loadWithComponents(TagValueInput.create(ProblemReporter.DISCARDING, level.registryAccess(), merged));
        return new BlockImage(state, entity.saveWithoutMetadata(level.registryAccess()));
    }
}
