package com.bayzyl;

import org.bukkit.Location;
import org.bukkit.block.Block;
import org.bukkit.block.BlockState;
import org.bukkit.block.Campfire;
import org.bukkit.block.Chest;
import org.bukkit.block.TileState;
import org.bukkit.block.data.BlockData;
import org.bukkit.inventory.InventoryHolder;
import org.bukkit.inventory.ItemStack;
import org.bukkit.loot.Lootable;

import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

/** Reads what chests, signs, lecterns, campfires and the like hold. */
final class BlockContents {
    /** Asking a block for its contents is slow, but whether it can have any depends only on its state. */
    private final Map<BlockData, Boolean> canHold = new HashMap<>();

    /** A snapshot of what the block holds, or null if blocks in that state never hold anything. */
    BlockState of(Block block, BlockData state) {
        return canHold.computeIfAbsent(state, unseen -> block.getState() instanceof TileState) ? block.getState() : null;
    }

    /**
     * Empties a block that is about to be replaced. The server scatters the contents of a container when another block
     * takes its place, so after a move or an undo everything in it would exist twice.
     *
     * @param known the contents that are safe elsewhere, or null for none. Items that somebody has put in since are
     *              dropped, because they would be lost otherwise
     */
    static void discard(Block block, BlockState known) {
        BlockState now = block.getState();
        if (!(now instanceof TileState)) {
            return;
        }
        // The copy answers with what was recorded. The original would look at the block that stands there today.
        dropAdded(now, known == null ? null : known.copy(), block.getLocation());
        // A blank state of the same block covers every kind, down to the experience a furnace has saved up.
        block.getBlockData().createBlockState().copy(block.getLocation()).update(true, false);
    }

    /** Drops the items in a block or an entity that were not there when it was recorded. */
    static void dropAdded(Object now, Object known, Location where) {
        if (known instanceof Lootable unopened && unopened.getLootTable() != null) {
            // It comes back unopened and will be filled again. What it holds now is mostly the loot it was made with.
            return;
        }
        for (ItemStack stack : added(items(now), items(known))) {
            where.getWorld().dropItemNaturally(where, stack);
        }
    }

    /** One half of a double chest has an inventory of its own. A campfire has none, only food. */
    private static ItemStack[] items(Object holder) {
        if (holder instanceof Chest chest) {
            return chest.getBlockInventory().getContents();
        }
        if (holder instanceof InventoryHolder container) {
            return container.getInventory().getContents();
        }
        if (holder instanceof Campfire campfire) {
            ItemStack[] food = new ItemStack[campfire.getSize()];
            for (int slot = 0; slot < food.length; slot++) {
                food[slot] = campfire.getItem(slot);
            }
            return food;
        }
        return new ItemStack[0];
    }

    /** The items in {@code now} that are not in {@code before}, whatever slots they are in. */
    static List<ItemStack> added(ItemStack[] now, ItemStack[] before) {
        List<ItemStack> known = new ArrayList<>();
        for (ItemStack stack : before) {
            if (stack != null) {
                known.add(stack.clone());
            }
        }
        List<ItemStack> added = new ArrayList<>();
        for (ItemStack stack : now) {
            if (stack == null) {
                continue;
            }
            int left = stack.getAmount();
            for (ItemStack same : known) {
                if (left > 0 && same.getAmount() > 0 && stack.isSimilar(same)) {
                    int matched = Math.min(left, same.getAmount());
                    left -= matched;
                    same.setAmount(same.getAmount() - matched);
                }
            }
            if (left > 0) {
                ItemStack more = stack.clone();
                more.setAmount(left);
                added.add(more);
            }
        }
        return added;
    }
}
