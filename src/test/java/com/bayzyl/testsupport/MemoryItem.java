package com.bayzyl.testsupport;

import org.bukkit.inventory.Inventory;
import org.bukkit.inventory.ItemStack;

import java.util.ArrayList;
import java.util.Arrays;
import java.util.List;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyInt;
import static org.mockito.Mockito.doAnswer;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

/** Item stacks and inventories that work without a server. A stack reads as "3 emerald". */
public final class MemoryItem {
    private MemoryItem() {
    }

    public static ItemStack stack(String kind, int amount) {
        ItemStack stack = mock(ItemStack.class);
        int[] count = {amount};
        when(stack.toString()).thenAnswer(call -> count[0] + " " + kind);
        when(stack.getAmount()).thenAnswer(call -> count[0]);
        doAnswer(call -> count[0] = call.getArgument(0)).when(stack).setAmount(anyInt());
        when(stack.clone()).thenAnswer(call -> stack(kind, count[0]));
        when(stack.isSimilar(any())).thenAnswer(call -> call.getArgument(0).toString().endsWith(" " + kind));
        return stack;
    }

    /** An inventory backed by the given list, so clearing it empties the list. */
    static Inventory inventory(List<ItemStack> items) {
        Inventory inventory = mock(Inventory.class);
        when(inventory.getContents()).thenAnswer(call -> items.toArray(ItemStack[]::new));
        doAnswer(call -> {
            items.clear();
            return null;
        }).when(inventory).clear();
        return inventory;
    }

    static List<ItemStack> copy(List<ItemStack> items) {
        return new ArrayList<>(items.stream().map(ItemStack::clone).toList());
    }

    public static Inventory inventory(ItemStack... items) {
        return inventory(new ArrayList<>(Arrays.asList(items)));
    }
}
