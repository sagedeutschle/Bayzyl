package com.bayzyl;

import org.bukkit.Location;
import org.bukkit.World;
import org.bukkit.block.Block;
import org.bukkit.block.BlockState;
import org.bukkit.block.Campfire;
import org.bukkit.block.Chest;
import org.bukkit.block.data.BlockData;
import org.bukkit.inventory.Inventory;
import org.bukkit.inventory.ItemStack;
import org.bukkit.loot.LootTable;
import org.junit.jupiter.api.Test;

import java.util.ArrayList;
import java.util.List;

import static com.bayzyl.testsupport.MemoryItem.inventory;
import static com.bayzyl.testsupport.MemoryItem.stack;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

final class BlockContentsTest {
    private static List<String> added(ItemStack[] now, ItemStack... before) {
        List<String> names = new ArrayList<>();
        BlockContents.added(now, before).forEach(stack -> names.add(stack.toString()));
        return names;
    }

    @Test
    void onlyWhatWasPutInSinceCountsAsAdded() {
        ItemStack[] before = {stack("diamond", 5), null, stack("dirt", 64)};
        assertEquals(List.of(), added(before, before));
        assertEquals(List.of(), added(new ItemStack[]{null, null, null}, before), "taking things out adds nothing");
        assertEquals(List.of("3 diamond", "1 gold"),
                added(new ItemStack[]{stack("diamond", 8), stack("gold", 1), stack("dirt", 64)}, before));
    }

    /** What falls to the ground when a block is cleared that held {@code known} when it was recorded. */
    private static List<String> droppedBy(BlockState now, BlockState known) {
        World world = mock(World.class);
        List<String> dropped = new ArrayList<>();
        when(world.dropItemNaturally(any(Location.class), any(ItemStack.class))).thenAnswer(call -> {
            dropped.add(call.getArgument(1).toString());
            return null;
        });
        Location where = new Location(world, 1, 2, 3);
        BlockState blank = mock(BlockState.class);
        BlockData data = mock(BlockData.class);
        when(data.createBlockState()).thenReturn(blank);
        when(blank.copy(where)).thenReturn(blank);
        when(known.copy()).thenReturn(known);
        Block block = mock(Block.class);
        when(block.getWorld()).thenReturn(world);
        when(block.getLocation()).thenReturn(where);
        when(block.getBlockData()).thenReturn(data);
        when(block.getState()).thenReturn(now);

        BlockContents.discard(block, known);

        verify(blank).update(true, false);
        return dropped;
    }

    private static Chest chest(boolean unopened, ItemStack... items) {
        Chest chest = mock(Chest.class);
        Inventory inside = inventory(items);
        when(chest.getBlockInventory()).thenReturn(inside);
        when(chest.getLootTable()).thenReturn(unopened ? mock(LootTable.class) : null);
        return chest;
    }

    private static Campfire campfire(ItemStack... food) {
        Campfire campfire = mock(Campfire.class);
        when(campfire.getSize()).thenReturn(food.length);
        when(campfire.getItem(org.mockito.ArgumentMatchers.anyInt())).thenAnswer(call -> food[call.<Integer>getArgument(0)]);
        return campfire;
    }

    @Test
    void whatWasPutInSinceIsDropped() {
        assertEquals(List.of("2 emerald"), droppedBy(chest(false, stack("gold", 1), stack("emerald", 2)), chest(false, stack("gold", 1))));
        assertEquals(List.of("1 beef"), droppedBy(campfire(stack("cod", 1), stack("beef", 1), null, null),
                campfire(stack("cod", 1), null, null, null)));
    }

    /** The chest comes back unopened and will be filled once more, so its loot would exist twice. */
    @Test
    void lootThatAChestWasMadeWithIsNoAddition() {
        assertEquals(List.of(), droppedBy(chest(false, stack("saddle", 1), stack("bread", 3)), chest(true)));
    }

    @Test
    void sortingAChestAddsNothing() {
        ItemStack[] sorted = {stack("dirt", 32), stack("dirt", 32), stack("diamond", 5)};
        assertEquals(List.of(), added(sorted, stack("diamond", 5), null, stack("dirt", 64)));
    }
}
