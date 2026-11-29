package com.bayzyl;

import com.bayzyl.redstone.RepeaterInputPower;
import org.bukkit.Location;
import org.bukkit.block.Block;
import org.bukkit.block.data.BlockData;
import org.bukkit.block.data.type.Repeater;

public final class BlockChange {
    private final Location location;
    private final BlockData before;
    private final BlockData after;
    private final boolean applyPhysics;

    public BlockChange(Location location, BlockData before, BlockData after) {
        this(location, before, after, false);
    }

    public BlockChange(Location location, BlockData before, BlockData after, boolean applyPhysics) {
        this.location = location;
        this.before = before;
        this.after = after;
        this.applyPhysics = applyPhysics;
    }

    public Location getLocation() {
        return location;
    }

    public BlockData getBefore() {
        return before;
    }

    public BlockData getAfter() {
        return after;
    }

    public boolean appliesPhysics() {
        return applyPhysics;
    }

    void restore(BlockData data) {
        Block block = location.getBlock();
        if (applyPhysics && data instanceof Repeater repeater) {
            // A switch can change while this rotation is on the undo/redo stack.
            Boolean powered = RepeaterInputPower.read(block.getRelative(repeater.getFacing()).getBlockData());
            if (powered != null && repeater.isPowered() != powered) {
                Repeater live = (Repeater) repeater.clone();
                live.setPowered(powered);
                data = live;
            }
        }
        block.setBlockData(data, applyPhysics);
    }
}
