package com.bayzyl.builder.phases;

import static org.mockito.Mockito.*;

import com.bayzyl.Selection;
import com.bayzyl.SelectionType;

import org.bukkit.Location;
import org.bukkit.World;
import org.bukkit.entity.Player;
import org.junit.jupiter.api.Test;

class PhaseToolsTest {
    @Test
    void mixedWorldsNeverReadBlocks() {
        Player player = mock(Player.class);
        World a = mock(World.class), b = mock(World.class);
        when(player.getWorld()).thenReturn(a);
        PhaseTools.run(
                player,
                new Selection(
                        new Location(a, 1, 10, 1), new Location(b, 2, 12, 3), SelectionType.CUBOID),
                new String[0]);
        verify(player).sendMessage("Set both selection corners in your current world first.");
        verify(a, never()).getBlockAt(anyInt(), anyInt(), anyInt());
        verify(b, never()).getBlockAt(anyInt(), anyInt(), anyInt());
    }

    @Test
    void overflowSizeAndInvalidCoordinateStopBeforeProbingChunks() {
        Player player = mock(Player.class);
        World world = mock(World.class);
        when(player.getWorld()).thenReturn(world);
        when(world.getMinHeight()).thenReturn(-64);
        when(world.getMaxHeight()).thenReturn(320);
        PhaseTools.run(
                player,
                new Selection(
                        new Location(world, -2e9, -2e9, -2e9),
                        new Location(world, 2e9, 2e9, 2e9),
                        SelectionType.CUBOID),
                new String[0]);
        verify(player).sendMessage("Select at most 8192 blocks.");
        Location beyond = new Location(world, Integer.MAX_VALUE, 100, Integer.MAX_VALUE);
        PhaseTools.run(player, new Selection(beyond, beyond, SelectionType.CUBOID), new String[0]);
        verify(player).sendMessage("The selection extends beyond this world's build bounds.");
        verify(world, never()).isChunkLoaded(anyInt(), anyInt());
    }
}
