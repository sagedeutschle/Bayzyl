package com.bayzyl.platform;

import org.bukkit.Bukkit;
import org.bukkit.block.data.type.Shelf;

public final class PlatformShelves {
    private PlatformShelves() {
    }

    public static void mirrorChain(Shelf shelf) {
        // On 26.3 CraftBukkit's Shelf.SideChain ordinals differ from the underlying block state's enum.
        String state = shelf.getAsString();
        if (state.contains("side_chain=left")) {
            Bukkit.createBlockData(state.replace("side_chain=left", "side_chain=right")).copyTo(shelf);
        } else if (state.contains("side_chain=right")) {
            Bukkit.createBlockData(state.replace("side_chain=right", "side_chain=left")).copyTo(shelf);
        }
    }
}
