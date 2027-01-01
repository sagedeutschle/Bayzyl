package com.bayzyl;

import com.bayzyl.testsupport.MemoryWorld;
import org.bukkit.Bukkit;
import org.bukkit.Location;
import org.bukkit.World;
import org.bukkit.block.BlockState;
import org.bukkit.block.data.BlockData;
import org.bukkit.configuration.file.YamlConfiguration;
import org.bukkit.plugin.IllegalPluginAccessException;
import org.bukkit.plugin.java.JavaPlugin;
import org.bukkit.scheduler.BukkitScheduler;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;
import org.mockito.MockedStatic;

import java.io.File;
import java.nio.file.Files;
import java.util.List;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.mockStatic;
import static org.mockito.Mockito.when;

final class PersistentEditHistoryServiceTest {
    @TempDir
    File dataFolder;

    @Test
    void saveDuringPluginDisableWritesSynchronouslyInsteadOfThrowing() throws Exception {
        JavaPlugin plugin = mock(JavaPlugin.class);
        when(plugin.getDataFolder()).thenReturn(dataFolder);
        World world = mock(World.class);
        when(world.getName()).thenReturn("world");
        BlockData stone = mock(BlockData.class);
        when(stone.getAsString()).thenReturn("minecraft:stone");
        BlockData air = mock(BlockData.class);
        when(air.getAsString()).thenReturn("minecraft:air");
        Location location = new Location(world, 1, 2, 3);
        EditAction action = new EditAction(List.of(
                new BlockChange(location, air, stone), new BlockChange(location, stone, air, true)));
        UUID player = UUID.randomUUID();

        try (MockedStatic<Bukkit> bukkit = mockStatic(Bukkit.class)) {
            BukkitScheduler scheduler = mock(BukkitScheduler.class);
            // Bukkit throws this (a plain RuntimeException) for tasks registered from onDisable.
            when(scheduler.runTaskAsynchronously(any(JavaPlugin.class), any(Runnable.class)))
                    .thenThrow(new IllegalPluginAccessException("Plugin attempted to register task while disabled"));
            bukkit.when(Bukkit::getScheduler).thenReturn(scheduler);

            new PersistentEditHistoryService(plugin).save(player, List.of(action), List.of());
            bukkit.when(() -> Bukkit.getWorld("world")).thenReturn(world);
            bukkit.when(() -> Bukkit.createBlockData("minecraft:air")).thenReturn(air);
            bukkit.when(() -> Bukkit.createBlockData("minecraft:stone")).thenReturn(stone);
            List<BlockChange> restored = new PersistentEditHistoryService(plugin).load(player).undoActions().getFirst().getChanges();
            assertFalse(restored.get(0).appliesPhysics());
            assertTrue(restored.get(1).appliesPhysics());
        }

        File file = new File(dataFolder, "edit-history.yml");
        assertTrue(file.isFile());
        assertTrue(Files.readString(file.toPath()).contains("minecraft:stone"));
        assertFalse(new File(dataFolder, "edit-history.yml.tmp").exists());
    }

    @Test
    void oversizeStubEndsTheLoadedChainSoOlderEntriesAreNotAppliedOutOfOrder() throws Exception {
        UUID playerId = UUID.randomUUID();
        YamlConfiguration yaml = new YamlConfiguration();
        String root = "players." + playerId + ".undo.";
        for (int slot : new int[]{0, 2}) {
            yaml.set(root + slot + ".blocks.0.location.world", "world");
            yaml.set(root + slot + ".blocks.0.location.x", slot);
            yaml.set(root + slot + ".blocks.0.location.y", 64);
            yaml.set(root + slot + ".blocks.0.location.z", 0);
            yaml.set(root + slot + ".blocks.0.before", "minecraft:air");
            yaml.set(root + slot + ".blocks.0.after", "minecraft:stone");
        }
        yaml.set(root + "1.tooLargeToPersist", true);
        yaml.set(root + "1.blockCount", 99_999);
        yaml.save(new File(dataFolder, "edit-history.yml"));

        JavaPlugin plugin = mock(JavaPlugin.class);
        when(plugin.getDataFolder()).thenReturn(dataFolder);
        World world = mock(World.class);
        try (MockedStatic<Bukkit> bukkit = mockStatic(Bukkit.class)) {
            bukkit.when(() -> Bukkit.getWorld("world")).thenReturn(world);
            bukkit.when(() -> Bukkit.createBlockData(anyString())).thenReturn(mock(BlockData.class));

            PersistentEditHistoryService.LoadedHistory loaded =
                    new PersistentEditHistoryService(plugin).load(playerId);

            // Slot 2 is older than the stub in slot 1; undoing it would skip the stubbed edit.
            assertEquals(1, loaded.undoActions().size());
            assertEquals(0, loaded.undoActions().get(0).getChanges().get(0).getLocation().getBlockX());
        }
    }

    /** What a chest held cannot be saved here. Undoing such a move after a restart would bring back an empty chest. */
    @Test
    void editsThatMovedContentsAreNotOfferedAfterARestartAndNeitherIsAnythingOlder() {
        JavaPlugin plugin = mock(JavaPlugin.class);
        when(plugin.getDataFolder()).thenReturn(dataFolder);
        MemoryWorld memory = new MemoryWorld();
        UUID player = UUID.randomUUID();
        EditAction newest = new EditAction(List.of(new BlockChange(new Location(memory.world(), 1, 64, 0),
                memory.data("minecraft:air"), memory.data("minecraft:stone"))));
        CompactChangeList.Builder chest = new CompactChangeList.Builder(memory.world());
        chest.add(2, 64, 0, memory.data("minecraft:air"), memory.data("minecraft:chest"), null, mock(BlockState.class));
        EditAction oldest = new EditAction(List.of(new BlockChange(new Location(memory.world(), 3, 64, 0),
                memory.data("minecraft:air"), memory.data("minecraft:stone"))));

        try (MockedStatic<Bukkit> bukkit = mockStatic(Bukkit.class)) {
            BukkitScheduler scheduler = mock(BukkitScheduler.class);
            when(scheduler.runTaskAsynchronously(any(JavaPlugin.class), any(Runnable.class)))
                    .thenThrow(new IllegalPluginAccessException("Write it now"));
            bukkit.when(Bukkit::getScheduler).thenReturn(scheduler);
            bukkit.when(() -> Bukkit.getWorld("memory")).thenReturn(memory.world());
            bukkit.when(() -> Bukkit.createBlockData(anyString())).thenAnswer(call -> memory.data(call.getArgument(0)));

            new PersistentEditHistoryService(plugin).save(player, List.of(newest, new EditAction(chest.build()), oldest), List.of());
            List<EditAction> loaded = new PersistentEditHistoryService(plugin).load(player).undoActions();
            assertEquals(1, loaded.size());
            assertEquals(1, loaded.getFirst().getChanges().getFirst().getLocation().getBlockX());

            new PersistentEditHistoryService(plugin).save(player, List.of(new EditAction(chest.build())), List.of());
            assertTrue(new PersistentEditHistoryService(plugin).load(player).undoActions().isEmpty());
        }
    }
}
