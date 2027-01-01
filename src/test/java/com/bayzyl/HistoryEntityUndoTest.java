package com.bayzyl;

import org.bukkit.Location;
import org.bukkit.World;
import org.bukkit.block.Block;
import org.bukkit.block.data.BlockData;
import org.bukkit.entity.Player;
import org.bukkit.plugin.java.JavaPlugin;
import org.junit.jupiter.api.Test;
import org.mockito.InOrder;

import java.util.ArrayList;
import java.util.List;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyBoolean;
import static org.mockito.ArgumentMatchers.anyList;
import static org.mockito.Mockito.doAnswer;
import static org.mockito.Mockito.doThrow;
import static org.mockito.Mockito.inOrder;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

final class HistoryEntityUndoTest {
    @Test
    void undoRemovesCreatedEntitiesBeforeBlocksAndRespawnsDeletedEntitiesAfterThem() {
        UUID playerId = UUID.randomUUID();
        Player player = mock(Player.class);
        when(player.getUniqueId()).thenReturn(playerId);
        World world = mock(World.class);
        when(world.isChunkLoaded(0, 0)).thenReturn(false);
        Location where = new Location(world, 1, 64, 1);

        Block block = mock(Block.class);
        Location blockLocation = mock(Location.class);
        when(blockLocation.getBlock()).thenReturn(block);
        BlockData before = mock(BlockData.class);
        BlockData after = mock(BlockData.class);

        EntityChange created = mock(EntityChange.class);
        when(created.getKind()).thenReturn(EntityChange.Kind.CREATE);
        when(created.position()).thenReturn(where);
        EntityChange deleted = mock(EntityChange.class);
        when(deleted.getKind()).thenReturn(EntityChange.Kind.DELETE);
        when(deleted.position()).thenReturn(where);

        EditHistory history = new EditHistory();
        history.push(playerId, new EditAction(
                List.of(new BlockChange(blockLocation, before, after)), List.of(created, deleted)));
        HistoryService service = new HistoryService(history, new SelectionManager(),
                mock(PersistentEditHistoryService.class), mock(JavaPlugin.class));

        assertEquals(1, service.undo(player, 1));

        InOrder order = inOrder(world, created, block, deleted);
        // Entities in an unloaded chunk are invisible to Bukkit.getEntity, so the chunk must load first.
        order.verify(world).getChunkAt(0, 0);
        order.verify(created).undo();
        order.verify(block).setBlockData(before, false);
        order.verify(deleted).undo();
    }

    /** A frame falls off once its wall is gone, and a long redo leaves many ticks between the two. */
    @Test
    void redoTakesEntitiesAwayBeforeTheirBlocksAndPutsNewOnesUpAfterThem() {
        for (long spreadOutAbove : new long[]{100, 0}) {
            UUID playerId = UUID.randomUUID();
            Player player = mock(Player.class);
            when(player.getUniqueId()).thenReturn(playerId);
            when(player.isOnline()).thenReturn(true);
            Block block = mock(Block.class);
            Location where = mock(Location.class);
            when(where.getBlock()).thenReturn(block);
            BlockData before = mock(BlockData.class);
            BlockData after = mock(BlockData.class);
            EntityChange arrived = mock(EntityChange.class);
            when(arrived.getKind()).thenReturn(EntityChange.Kind.CREATE);
            EntityChange left = mock(EntityChange.class);
            when(left.getKind()).thenReturn(EntityChange.Kind.DELETE);

            EditHistory history = new EditHistory();
            history.push(playerId, new EditAction(List.of(new BlockChange(where, before, after)), List.of(arrived, left)));
            List<Runnable> scheduled = new ArrayList<>();
            HistoryService service = new HistoryService(history, new SelectionManager(),
                    mock(PersistentEditHistoryService.class), mock(JavaPlugin.class), (task, delay, period) -> {
                        scheduled.add(task);
                        return scheduled::clear;
                    }, id -> player, new HistoryService.TaskPolicy(spreadOutAbove, 1, Long.MAX_VALUE));
            assertEquals(1, service.undo(player, 1));
            while (!scheduled.isEmpty()) {
                scheduled.getFirst().run();
            }
            assertEquals(1, service.redo(player, 1));
            while (!scheduled.isEmpty()) {
                scheduled.getFirst().run();
            }

            InOrder order = inOrder(left, block, arrived);
            order.verify(left).redo();
            order.verify(block).setBlockData(after, false);
            order.verify(arrived).redo();
        }
    }

    /** Half an undo leaves holes, and the entities that were due at its end would never come back. */
    @Test
    void aLongUndoOrRedoGoesOnAfterItsPlayerHasLeft() {
        for (boolean redo : new boolean[]{false, true}) {
            LongRun run = new LongRun();
            if (redo) {
                run.service.undo(run.player, 1);
                run.tickUntilIdle();
                run.service.redo(run.player, 1);
            } else {
                run.service.undo(run.player, 1);
            }
            org.mockito.Mockito.clearInvocations(run.saved, run.arrived, run.left);
            run.scheduled.getFirst().run();
            run.online = false;
            run.selections.clear(run.playerId);
            run.tickUntilIdle();

            assertEquals(redo ? List.of("after", "after", "after") : List.of("before", "before", "before"), run.world);
            if (redo) {
                verify(run.arrived).redo();
            } else {
                verify(run.left).undo();
            }
            assertFalse(run.service.hasAsyncHistoryTask(run.playerId));
            // What was saved when the player left must not be overwritten with the empty history of somebody who is away.
            verify(run.saved, never()).save(any(), anyList(), anyList());
            assertFalse(run.selections.get(run.playerId) != null && run.selections.get(run.playerId).isComplete());
        }
    }

    @Test
    void whenTheServerStopsARunningUndoIsFinishedFirst() {
        LongRun run = new LongRun();
        run.service.undo(run.player, 1);
        run.scheduled.getFirst().run();
        run.service.finishAll();
        assertEquals(List.of("before", "before", "before"), run.world);
        verify(run.left).undo();
        assertFalse(run.service.hasAsyncHistoryTask(run.playerId));
        assertEquals(List.of(), run.scheduled);
        verify(run.saved).save(any(), anyList(), anyList());
    }

    /** Three blocks, one a tick, with an entity that left and one that arrived. */
    private static final class LongRun {
        private final UUID playerId = UUID.randomUUID();
        private final Player player = mock(Player.class);
        private final EntityChange arrived = mock(EntityChange.class);
        private final EntityChange left = mock(EntityChange.class);
        private final List<String> world = new ArrayList<>(List.of("after", "after", "after"));
        private final List<Runnable> scheduled = new ArrayList<>();
        private final PersistentEditHistoryService saved = mock(PersistentEditHistoryService.class);
        private final SelectionManager selections = new SelectionManager();
        private final HistoryService service;
        private boolean online = true;

        LongRun() {
            when(player.getUniqueId()).thenReturn(playerId);
            when(player.isOnline()).thenAnswer(call -> online);
            when(arrived.getKind()).thenReturn(EntityChange.Kind.CREATE);
            when(left.getKind()).thenReturn(EntityChange.Kind.DELETE);
            BlockData before = mock(BlockData.class);
            BlockData after = mock(BlockData.class);
            List<BlockChange> changes = new ArrayList<>();
            for (int index = 0; index < world.size(); index++) {
                int at = index;
                Block block = mock(Block.class);
                doAnswer(call -> world.set(at, call.getArgument(0) == before ? "before" : "after"))
                        .when(block).setBlockData(any(BlockData.class), anyBoolean());
                Location where = mock(Location.class);
                when(where.getBlock()).thenReturn(block);
                changes.add(new BlockChange(where, before, after));
            }
            World somewhere = mock(World.class);
            SelectionSnapshot box = SelectionSnapshot.from(new Selection(new Location(somewhere, 0, 0, 0),
                    new Location(somewhere, 1, 1, 1), SelectionType.CUBOID));
            EditHistory history = new EditHistory();
            history.push(playerId, new EditAction(changes, List.of(arrived, left), List.of(), List.of(), box, box));
            JavaPlugin plugin = mock(JavaPlugin.class);
            when(plugin.getLogger()).thenReturn(java.util.logging.Logger.getAnonymousLogger());
            service = new HistoryService(history, selections, saved, plugin, (task, delay, period) -> {
                scheduled.add(task);
                return () -> scheduled.remove(task);
            }, id -> online ? player : null, new HistoryService.TaskPolicy(0, 1, Long.MAX_VALUE));
        }

        void tickUntilIdle() {
            for (int tick = 0; tick < 100 && !scheduled.isEmpty(); tick++) {
                scheduled.getFirst().run();
            }
        }
    }

    @Test
    void oneEntityThatCannotReturnDoesNotKeepTheOthersAway() {
        UUID playerId = UUID.randomUUID();
        Player player = mock(Player.class);
        when(player.getUniqueId()).thenReturn(playerId);
        EntityChange knot = mock(EntityChange.class);
        when(knot.getKind()).thenReturn(EntityChange.Kind.DELETE);
        doThrow(new IllegalArgumentException("No such place")).when(knot).undo();
        EntityChange frame = mock(EntityChange.class);
        when(frame.getKind()).thenReturn(EntityChange.Kind.DELETE);

        EditHistory history = new EditHistory();
        history.push(playerId, new EditAction(List.of(), List.of(frame, knot)));
        HistoryService service = new HistoryService(history, new SelectionManager(),
                mock(PersistentEditHistoryService.class), mock(JavaPlugin.class));

        assertEquals(1, service.undo(player, 1));
        verify(frame).undo();
    }
}
