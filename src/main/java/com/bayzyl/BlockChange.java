package com.bayzyl;

import com.bayzyl.redstone.RepeaterInputPower;
import org.bukkit.Location;
import org.bukkit.block.Block;
import org.bukkit.block.BlockState;
import org.bukkit.block.data.BlockData;
import org.bukkit.block.data.type.Repeater;

public final class BlockChange {
    private final Location location;
    private final BlockData before;
    private final BlockData after;
    private final boolean applyPhysics;
    /** What was inside the block, such as a chest's items or a sign's text. Null when that is not known. */
    private final BlockState beforeContents;
    private final BlockState afterContents;

    public BlockChange(Location location, BlockData before, BlockData after) {
        this(location, before, after, false);
    }

    public BlockChange(Location location, BlockData before, BlockData after, boolean applyPhysics) {
        this(location, before, after, applyPhysics, null, null);
    }

    private BlockChange(Location location, BlockData before, BlockData after, boolean applyPhysics,
                        BlockState beforeContents, BlockState afterContents) {
        this.location = location;
        this.before = before;
        this.after = after;
        this.applyPhysics = applyPhysics;
        this.beforeContents = beforeContents;
        this.afterContents = afterContents;
    }

    /** The same change, able to restore what the block held on either side of it. */
    public BlockChange withContents(BlockState before, BlockState after) {
        return new BlockChange(location, this.before, this.after, applyPhysics, before, after);
    }

    /** The same change with equal but shared state objects. */
    BlockChange withStates(BlockData before, BlockData after) {
        return new BlockChange(location, before, after, applyPhysics, beforeContents, afterContents);
    }

    /** Whether this knows what the block held before or after. */
    boolean hasContents() {
        return beforeContents != null || afterContents != null;
    }

    public void undo() {
        restore(before, beforeContents, afterContents);
    }

    public void redo() {
        restore(after, afterContents, beforeContents);
    }

    private void restore(BlockData data, BlockState contents, BlockState replaced) {
        if (replaced != null || contents != null) {
            // Also where nothing was known to stand. Somebody may have put a chest there, and a chest that replaces a
            // chest takes over what is inside, which would then be overwritten.
            BlockContents.discard(location.getBlock(), replaced);
        }
        if (contents == null) {
            restore(data);
            return;
        }
        location.getBlock().setBlockData(data, applyPhysics);
        BlockState placed = contents.copy(location);
        placed.setBlockData(data.clone());
        placed.update(true, false);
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

    public void restore(BlockData data) {
        Block block = location.getBlock();
        if (isSign(data) && block.getType() != data.getMaterial() && block.getState() instanceof org.bukkit.block.Sign sign
                && com.bayzyl.planning.BuildPlan.matchingSigns(data.getMaterial().getKey().toString(), sign.getType().getKey().toString())) {
            // The snapshot includes both text sides, wax, dye, glow and plugin metadata. Preserve the
            // live contents even if a player edited the sign between refit and undo.
            sign.setBlockData(data);
            if (!sign.update(true, applyPhysics)) throw new IllegalStateException("Could not restore sign at " + location);
            return;
        }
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

    private static boolean isSign(BlockData data) {
        return data instanceof org.bukkit.block.data.type.Sign || data instanceof org.bukkit.block.data.type.WallSign
                || data instanceof org.bukkit.block.data.type.HangingSign || data instanceof org.bukkit.block.data.type.WallHangingSign;
    }
}
