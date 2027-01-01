package com.bayzyl;

import com.bayzyl.testsupport.MemoryWorld;
import org.bukkit.Location;
import org.bukkit.block.BlockState;
import org.bukkit.block.data.BlockData;
import org.bukkit.entity.Player;
import org.bukkit.plugin.java.JavaPlugin;
import org.junit.jupiter.api.Test;

import java.util.ArrayList;
import java.util.List;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertSame;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

final class CompactChangeListTest {
    private final MemoryWorld memory = new MemoryWorld();

    @Test
    void aLongListReturnsExactlyWhatWentIn() {
        BlockData[] states = new BlockData[40];
        for (int i = 0; i < states.length; i++) {
            states[i] = memory.data("minecraft:wheat[age=" + i + "]");
        }
        CompactChangeList.Builder builder = new CompactChangeList.Builder(memory.world());
        for (int i = 0; i < 150_000; i++) {
            builder.add(i - 75_000, i % 384 - 64, -i, states[i % 40], states[(i + 7) % 40], null, null);
        }
        List<BlockChange> changes = builder.build();

        assertEquals(150_000, changes.size());
        for (int i : new int[]{0, 1, 65_535, 65_536, 131_071, 131_072, 149_999}) {
            BlockChange change = changes.get(i);
            assertEquals(new Location(memory.world(), i - 75_000, i % 384 - 64, -i), change.getLocation());
            assertSame(states[i % 40], change.getBefore());
            assertSame(states[(i + 7) % 40], change.getAfter());
        }
    }

    @Test
    void undoAndRedoPutTheRightThingsBackInAChest() {
        String chest = "minecraft:chest[facing=north]";
        memory.setContainer(1, 64, 1, chest, "gold");
        BlockState gold = memory.world().getBlockAt(1, 64, 1).getState();
        memory.setContainer(1, 64, 1, chest, "dirt");
        BlockState dirt = memory.world().getBlockAt(1, 64, 1).getState();

        // Both sides look the same from outside: only the contents tell them apart.
        BlockChange change = new BlockChange(new Location(memory.world(), 1, 64, 1), memory.data(chest), memory.data(chest))
                .withContents(gold, dirt);

        change.undo();
        assertEquals("gold", memory.inside(1, 64, 1));
        change.redo();
        assertEquals("dirt", memory.inside(1, 64, 1));
    }

    @Test
    void aCompactListKeepsContentsToo() {
        String chest = "minecraft:chest[facing=north]";
        memory.setContainer(5, 70, 5, chest, "diamonds");
        BlockState diamonds = memory.world().getBlockAt(5, 70, 5).getState();
        CompactChangeList.Builder builder = new CompactChangeList.Builder(memory.world());
        builder.add(5, 70, 5, memory.data(chest), memory.data("minecraft:air"), diamonds, null);
        List<BlockChange> changes = builder.build();

        changes.getFirst().redo();
        assertEquals("minecraft:air", memory.get(5, 70, 5));
        assertNull(memory.inside(5, 70, 5));
        changes.getFirst().undo();
        assertEquals("diamonds", memory.inside(5, 70, 5));
    }

    @Test
    void theHistoryHousekeepingLeavesContentsAndCompactListsIntact() {
        String chest = "minecraft:chest[facing=north]";
        memory.setContainer(0, 64, 0, chest, "gold");
        BlockState gold = memory.world().getBlockAt(0, 64, 0).getState();
        List<BlockChange> ordinary = new ArrayList<>(List.of(new BlockChange(new Location(memory.world(), 0, 64, 0),
                memory.data(chest), memory.data("minecraft:air")).withContents(gold, null)));
        CompactChangeList.Builder builder = new CompactChangeList.Builder(memory.world());
        builder.add(0, 64, 0, memory.data(chest), memory.data("minecraft:stone"), gold, null);

        BlockDataInterner interner = new BlockDataInterner();
        for (List<BlockChange> changes : List.of(ordinary, builder.build())) {
            EditAction action = new EditAction(changes);
            action.compact(interner);
            assertTrue(action.isCompacted());
            memory.set(0, 64, 0, "minecraft:dirt");
            action.getChanges().getFirst().undo();
            assertEquals("gold", memory.inside(0, 64, 0));
        }
    }

    @Test
    void theUndoCommandRestoresContents() {
        String chest = "minecraft:chest[facing=north]";
        memory.setContainer(2, 64, 2, chest, "gold");
        BlockState gold = memory.world().getBlockAt(2, 64, 2).getState();
        CompactChangeList.Builder builder = new CompactChangeList.Builder(memory.world());
        builder.add(2, 64, 2, memory.data(chest), memory.data("minecraft:air"), gold, null);
        builder.build().getFirst().redo();

        UUID id = UUID.randomUUID();
        Player player = mock(Player.class);
        when(player.getUniqueId()).thenReturn(id);
        EditHistory history = new EditHistory();
        history.push(id, new EditAction(builder.build()));
        HistoryService service = new HistoryService(history, new SelectionManager(),
                mock(PersistentEditHistoryService.class), mock(JavaPlugin.class));

        assertEquals(1, service.undo(player, 1));
        assertEquals("gold", memory.inside(2, 64, 2));
        assertEquals(1, service.redo(player, 1));
        assertEquals("minecraft:air", memory.get(2, 64, 2));
    }
}
