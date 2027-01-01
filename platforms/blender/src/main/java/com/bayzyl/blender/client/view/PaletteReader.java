package com.bayzyl.blender.client.view;

import com.bayzyl.blender.client.render.GhostBlocks;
import com.bayzyl.blender.geometry.Box;
import net.minecraft.client.Minecraft;
import net.minecraft.util.Util;
import net.minecraft.world.level.block.Block;

import java.util.List;
import java.util.Map;
import java.util.concurrent.CompletableFuture;
import java.util.function.Supplier;
import java.util.stream.Collectors;

/** Works out what a selection is made of. */
final class PaletteReader {
    /** The longest mix that still fits comfortably in a command. */
    private static final int MOST_IN_A_MIX = 8;

    record Share(Block block, double percent) {
    }

    private Box read;
    private CompletableFuture<List<Share>> result;

    void read(Box box) {
        if (box == null || box.volume() > GhostBlocks.MAX_CELLS) {
            read = null;
            result = null;
            return;
        }
        read = box;
        Supplier<GhostBlocks> blocks = GhostBlocks.capture(Minecraft.getInstance().level, box);
        result = CompletableFuture.supplyAsync(() -> count(blocks.get()), Util.backgroundExecutor());
    }

    private static List<Share> count(GhostBlocks blocks) {
        Map<Block, Integer> counts = blocks.count();
        double total = counts.values().stream().mapToInt(Integer::intValue).sum();
        return counts.entrySet().stream().sorted(Map.Entry.<Block, Integer>comparingByValue().reversed())
                .map(entry -> new Share(entry.getKey(), entry.getValue() * 100 / total)).toList();
    }

    /** The blocks of the box last read, most common first. Empty until they have been counted. */
    List<Share> shares(Box box) {
        boolean ready = box != null && box.equals(read) && result != null && result.isDone() && !result.isCompletedExceptionally();
        return ready ? result.join() : List.of();
    }

    boolean hasRead(Box box) {
        return box != null && box.equals(read);
    }

    /** The most common blocks as Bayzyl's commands write a mix, such as {@code 60%stone,40%andesite}. */
    static String mix(List<Share> shares) {
        if (shares.size() == 1) {
            return BlockCatalog.idOf(shares.getFirst().block());
        }
        return shares.stream().limit(MOST_IN_A_MIX)
                .map(share -> Math.max(1, Math.round(share.percent())) + "%" + BlockCatalog.idOf(share.block()))
                .collect(Collectors.joining(","));
    }
}
