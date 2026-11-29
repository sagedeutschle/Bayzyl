package com.bayzyl.platform;

import org.bukkit.block.data.SideChaining;
import org.bukkit.block.data.type.Shelf;

public final class PlatformShelves {
    private PlatformShelves() {}

    public static void mirrorChain(Shelf shelf) {
        switch (shelf.getSideChain()) {
            case LEFT -> shelf.setSideChain(SideChaining.ChainPart.RIGHT);
            case RIGHT -> shelf.setSideChain(SideChaining.ChainPart.LEFT);
            default -> { }
        }
    }
}
