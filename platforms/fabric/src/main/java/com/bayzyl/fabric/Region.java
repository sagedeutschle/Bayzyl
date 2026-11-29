package com.bayzyl.fabric;

import com.mojang.brigadier.exceptions.CommandSyntaxException;
import com.mojang.brigadier.exceptions.SimpleCommandExceptionType;
import net.minecraft.core.BlockPos;
import net.minecraft.network.chat.Component;
import net.minecraft.server.level.ServerLevel;

record Region(BlockPos min, BlockPos max) {
    static Region between(BlockPos a, BlockPos b) {
        return new Region(new BlockPos(Math.min(a.getX(), b.getX()), Math.min(a.getY(), b.getY()), Math.min(a.getZ(), b.getZ())),
                new BlockPos(Math.max(a.getX(), b.getX()), Math.max(a.getY(), b.getY()), Math.max(a.getZ(), b.getZ())));
    }

    long volume() {
        try {
            long width = (long) max.getX() - min.getX() + 1;
            long depth = (long) max.getZ() - min.getZ() + 1;
            long height = (long) max.getY() - min.getY() + 1;
            return Math.multiplyExact(Math.multiplyExact(width, depth), height);
        } catch (ArithmeticException overflow) {
            return Long.MAX_VALUE;
        }
    }

    void requireAvailable(ServerLevel level, long cap) throws CommandSyntaxException {
        if (volume() > cap) throw error("Select a smaller area. This operation allows " + cap + " blocks.");
        if (!level.isInWorldBounds(min) || !level.isInWorldBounds(max)
                || !level.getWorldBorder().isWithinBounds(min) || !level.getWorldBorder().isWithinBounds(max)) {
            throw error("The area extends beyond the world bounds.");
        }
        if (!level.hasChunksAt(min, max)) throw error("Load the entire area before running this command.");
    }

    Iterable<BlockPos> blocks() {
        return BlockPos.betweenClosed(min, max);
    }

    static CommandSyntaxException error(String message) {
        return new SimpleCommandExceptionType(Component.literal(message)).create();
    }
}
