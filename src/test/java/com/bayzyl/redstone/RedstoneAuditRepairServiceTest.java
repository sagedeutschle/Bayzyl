package com.bayzyl.redstone;

import com.bayzyl.BlockMask;
import com.bayzyl.EditHistory;
import com.bayzyl.GlobalMaskService;
import com.bayzyl.HistoryService;
import com.bayzyl.PersistentEditHistoryService;
import com.bayzyl.SelectionManager;
import com.bayzyl.security.BayzylAccess;
import org.bukkit.Location;
import org.bukkit.Material;
import org.bukkit.World;
import org.bukkit.block.Block;
import org.bukkit.block.BlockFace;
import org.bukkit.block.data.BlockData;
import org.bukkit.block.data.Powerable;
import org.bukkit.block.data.type.Repeater;
import org.bukkit.entity.Player;
import org.bukkit.plugin.java.JavaPlugin;
import org.junit.jupiter.api.Test;

import java.util.List;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

class RedstoneAuditRepairServiceTest {
    private final Player player = mock(Player.class);
    private final World world = mock(World.class);
    private final UUID playerId = UUID.randomUUID();
    private final UUID worldId = UUID.randomUUID();
    private final AuditRepair plan = new AuditRepair(new AuditPosition(2, 64, 2), Side.EAST);
    private final EditHistory edits = new EditHistory();
    private final GlobalMaskService masks = new GlobalMaskService();
    private final HistoryService history = new HistoryService(edits, new SelectionManager(),
            mock(PersistentEditHistoryService.class), mock(JavaPlugin.class));
    private final RedstoneAuditRepairService service = new RedstoneAuditRepairService(history, masks, new BayzylAccess());
    private final Block block = mock(Block.class);
    private final Repeater before = mock(Repeater.class);
    private final Repeater after = mock(Repeater.class);

    RedstoneAuditRepairServiceTest() {
        when(player.getUniqueId()).thenReturn(playerId);
        when(player.getWorld()).thenReturn(world);
        when(world.getUID()).thenReturn(worldId);
        when(world.getBlockAt(2, 64, 2)).thenReturn(block);
        when(block.getBlockData()).thenReturn(before);
        when(before.getMaterial()).thenReturn(Material.REPEATER);
        when(before.getFacing()).thenReturn(BlockFace.EAST);
        when(before.clone()).thenReturn(after);
    }

    @Test
    void permissionMaskChunkLockAndFacingGuardsPreventWritesAndHistoryEntries() {
        assertNotNull(service.apply(player, worldId, plan));
        when(player.hasPermission("bayzyl.edit")).thenReturn(true);
        assertNotNull(service.apply(player, UUID.randomUUID(), plan));
        assertNotNull(service.apply(player, worldId, plan));
        verify(world, never()).getBlockAt(2, 64, 2);
        when(world.isChunkLoaded(0, 0)).thenReturn(true);
        masks.set(playerId, new BlockMask("stone", List.of(), List.of(Material.STONE)));
        assertNotNull(service.apply(player, worldId, plan));
        masks.clear(playerId);
        when(before.isLocked()).thenReturn(true);
        assertNotNull(service.apply(player, worldId, plan));
        when(before.isLocked()).thenReturn(false);
        when(before.getFacing()).thenReturn(BlockFace.NORTH);
        assertNotNull(service.apply(player, worldId, plan));
        verify(before, never()).clone();
        assertTrue(edits.snapshotUndo(playerId, 2).isEmpty());
    }

    @Test
    void rotatesWithPowerFromTheSourceAndRecordsOnePhysicsAwareUndoRedo() {
        when(player.hasPermission("bayzyl.edit")).thenReturn(true);
        when(world.isChunkLoaded(0, 0)).thenReturn(true);
        Block source = mock(Block.class);
        BlockData sourceData = mock(BlockData.class);
        when(block.getRelative(BlockFace.WEST)).thenReturn(source);
        when(source.getBlockData()).thenReturn(sourceData);
        when(sourceData.getMaterial()).thenReturn(Material.REDSTONE_BLOCK);
        Block lamp = mock(Block.class);
        BlockData lampData = mock(BlockData.class);
        when(block.getRelative(BlockFace.EAST)).thenReturn(lamp);
        when(lamp.getBlockData()).thenReturn(lampData);
        when(lampData.getMaterial()).thenReturn(Material.REDSTONE_LAMP);
        when(after.getFacing()).thenReturn(BlockFace.WEST);
        when(after.isPowered()).thenReturn(true);
        Location location = mock(Location.class);
        when(block.getLocation()).thenReturn(location);
        when(location.getBlock()).thenReturn(block);
        assertNull(service.apply(player, worldId, plan));
        verify(after).setFacing(BlockFace.WEST);
        verify(after).setPowered(true);
        assertEquals(1, edits.peekUndo(playerId).getChanges().size());
        assertEquals(1, history.undo(player, 1));
        verify(block).setBlockData(before, true);
        assertEquals(1, history.redo(player, 1));
        verify(block, times(2)).setBlockData(after, true);
        assertEquals(1, history.undo(player, 1));
        Powerable lever = mock(Powerable.class);
        when(lever.getMaterial()).thenReturn(Material.LEVER);
        when(source.getBlockData()).thenReturn(lever);
        Repeater recomputed = mock(Repeater.class);
        when(after.clone()).thenReturn(recomputed);
        assertEquals(1, history.redo(player, 1));
        verify(recomputed).setPowered(false);
        verify(block).setBlockData(recomputed, true);
    }
}
