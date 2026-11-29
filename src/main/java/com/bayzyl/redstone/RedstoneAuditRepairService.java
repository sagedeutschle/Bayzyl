package com.bayzyl.redstone;

import com.bayzyl.BlockChange;
import com.bayzyl.BlockMask;
import com.bayzyl.GlobalMaskService;
import com.bayzyl.HistoryService;
import com.bayzyl.security.BayzylAccess;
import com.bayzyl.security.CommandCapability;
import org.bukkit.World;
import org.bukkit.block.Block;
import org.bukkit.block.BlockFace;
import org.bukkit.block.data.type.Repeater;
import org.bukkit.entity.Player;

import java.util.ArrayList;
import java.util.List;
import java.util.UUID;

/** Applies a single rotation on the command thread after the command has revalidated its topology. */
public final class RedstoneAuditRepairService implements RedstoneAuditCommand.RepairSink {
    private final HistoryService history;
    private final GlobalMaskService masks;
    private final BayzylAccess access;

    public RedstoneAuditRepairService(HistoryService history, GlobalMaskService masks, BayzylAccess access) {
        this.history = history;
        this.masks = masks;
        this.access = access;
    }

    @Override
    public String apply(Player player, UUID worldId, AuditRepair repair) {
        if (!access.allowed(player, CommandCapability.EDIT)) {
            return "You need bayzyl.edit to fix a circuit.";
        }
        World world = player.getWorld();
        AuditPosition pos = repair.position();
        if (!world.getUID().equals(worldId) || !world.isChunkLoaded(pos.x() >> 4, pos.z() >> 4)) {
            return "Return to the loaded circuit and run the audit again.";
        }
        Block block = world.getBlockAt(pos.x(), pos.y(), pos.z());
        if (!(block.getBlockData() instanceof Repeater before) || before.isLocked()
                || before.getFacing() != BlockFace.valueOf(repair.originalFacing().name())) {
            return "The repeater changed or is locked. Run the audit again.";
        }
        BlockMask mask = masks.get(player.getUniqueId());
        if (mask != null && !mask.matches(before.getMaterial())) {
            return "Your global mask excludes this repeater.";
        }
        Repeater after = (Repeater) before.clone();
        BlockFace input = before.getFacing().getOppositeFace();
        Boolean powered = RepeaterInputPower.read(block.getRelative(input).getBlockData());
        if (powered == null) {
            return "The power source changed. Run the audit again.";
        }
        after.setFacing(input);
        // Updating only the facing does not schedule the repeater's own input check. Start it in the
        // direct source's current state; subsequent input changes follow the repeater's original delay.
        after.setPowered(powered);
        block.setBlockData(after, true);
        BlockChange change = new BlockChange(block.getLocation(), before, after, true);
        history.record(player.getUniqueId(), new ArrayList<>(List.of(change)));
        return null;
    }
}
