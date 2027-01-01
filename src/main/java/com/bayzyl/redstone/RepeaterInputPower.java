package com.bayzyl.redstone;

import org.bukkit.Material;
import org.bukkit.block.data.BlockData;
import org.bukkit.block.data.Powerable;

/** Current binary state of the direct sources supported by an audit rotation. */
public final class RepeaterInputPower {
    private RepeaterInputPower() {
    }

    /** A different circuit can occupy this coordinate by the time the player requests undo or redo. */
    public static Boolean read(BlockData input) {
        if (input.getMaterial() == Material.REDSTONE_BLOCK) {
            return true;
        }
        if (input instanceof Powerable source) {
            return source.isPowered();
        }
        return input.getMaterial().isAir() ? Boolean.FALSE : null;
    }
}
