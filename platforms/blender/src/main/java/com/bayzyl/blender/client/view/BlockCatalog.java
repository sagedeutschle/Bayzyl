package com.bayzyl.blender.client.view;

import net.minecraft.core.registries.BuiltInRegistries;
import net.minecraft.world.item.ItemStack;
import net.minecraft.world.item.Items;
import net.minecraft.world.level.block.Block;

import java.util.ArrayList;
import java.util.List;
import java.util.Locale;

/** Every block that has an item to show, searchable by name. */
final class BlockCatalog {
    record Entry(Block block, String id, String name, ItemStack icon) {
        boolean matches(String[] words) {
            for (String word : words) {
                if (!id.contains(word) && !name.contains(word)) {
                    return false;
                }
            }
            return true;
        }
    }

    private final List<Entry> all = new ArrayList<>();
    private List<Entry> found;
    private String search = "";

    BlockCatalog() {
        for (Block block : BuiltInRegistries.BLOCK) {
            if (block.asItem() != Items.AIR) {
                ItemStack icon = new ItemStack(block);
                all.add(new Entry(block, idOf(block), icon.getHoverName().getString().toLowerCase(Locale.ROOT), icon));
            }
        }
        found = all;
    }

    /** The name commands use: {@code stone_bricks} rather than {@code minecraft:stone_bricks}. */
    static String idOf(Block block) {
        var id = BuiltInRegistries.BLOCK.getKey(block);
        return id.getNamespace().equals("minecraft") ? id.getPath() : id.toString();
    }

    void search(String text) {
        String wanted = text.trim().toLowerCase(Locale.ROOT);
        if (!wanted.equals(search)) {
            search = wanted;
            String[] words = wanted.split("\\s+");
            found = wanted.isEmpty() ? all : all.stream().filter(entry -> entry.matches(words)).toList();
        }
    }

    List<Entry> found() {
        return found;
    }
}
