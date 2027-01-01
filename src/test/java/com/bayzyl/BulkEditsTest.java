package com.bayzyl;

import com.bayzyl.blender.geometry.Box;
import com.bayzyl.blender.geometry.Placement;
import com.bayzyl.testsupport.MemoryWorld;
import org.bukkit.Bukkit;
import org.bukkit.Location;
import org.bukkit.entity.Player;
import org.bukkit.plugin.java.JavaPlugin;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mockito.MockedStatic;

import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.logging.Logger;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.mockStatic;
import static org.mockito.Mockito.when;

final class BulkEditsTest {
    private static final Box WALL = new Box(0, 64, 0, 9, 67, 0);

    private final MemoryWorld memory = new MemoryWorld();
    private final UUID id = UUID.randomUUID();
    private final Player player = mock(Player.class);
    private final JavaPlugin plugin = mock(JavaPlugin.class);
    private final SelectionManager selections = new SelectionManager();
    private final EditHistory history = new EditHistory();
    private final HistoryService historyService =
            new HistoryService(history, selections, mock(PersistentEditHistoryService.class), plugin);
    private final List<Runnable> scheduled = new ArrayList<>();
    private final Watcher watcher = new Watcher();
    private BulkEdits edits;

    @BeforeEach
    void setUp() {
        when(plugin.getLogger()).thenReturn(Logger.getAnonymousLogger());
        when(player.getUniqueId()).thenReturn(id);
        for (int x = WALL.minX(); x <= WALL.maxX(); x++) {
            for (int y = WALL.minY(); y <= WALL.maxY(); y++) {
                memory.set(x, y, 0, "minecraft:stone");
            }
        }
        memory.setContainer(4, 65, 0, "minecraft:chest[facing=north]", "gold");
        select(WALL);
        edits = edits(20, 1_000);
    }

    private BulkEdits edits(int blocksPerTick, long finishOnLeave) {
        return new BulkEdits(plugin, historyService, selections, (task, delay, period) -> {
            scheduled.add(task);
            return () -> scheduled.remove(task);
        }, memory::data, new BulkEdits.Pace(Long.MAX_VALUE, blocksPerTick, finishOnLeave));
    }

    private void select(Box box) {
        selections.setCuboid(id, new Location(memory.world(), box.minX(), box.minY(), box.minZ()),
                new Location(memory.world(), box.maxX(), box.maxY(), box.maxZ()));
    }

    private BulkEdits.Answer move(Placement placement, boolean confirmed) {
        return edits.move(player, new BulkTransform.Request(memory.world(), placement, false, 1, true, false),
                confirmed, false, watcher);
    }

    private void tick() {
        List.copyOf(scheduled).forEach(Runnable::run);
    }

    private void tickUntilIdle() {
        for (int i = 0; i < 1_000 && !scheduled.isEmpty(); i++) {
            tick();
        }
        assertTrue(scheduled.isEmpty(), "the edit never ended");
    }

    @Test
    void aMoveRunsOverSeveralTicksThenCanBeUndoneInOneStep() {
        Map<String, String> before = memory.snapshot();

        assertEquals(BulkEdits.Start.STARTED, move(Placement.shift(WALL, 3, 0, 5), false).start());
        tick();
        assertTrue(edits.isBusy(id));
        assertTrue(watcher.ended.isEmpty());
        tickUntilIdle();

        assertFalse(edits.isBusy(id));
        assertEquals(List.of(BulkEdits.End.DONE), watcher.ended);
        assertEquals("gold", memory.inside(7, 65, 5));
        Selection moved = selections.get(id);
        assertEquals(3, moved.getMinX());
        assertEquals(5, moved.getMinZ());

        assertEquals(1, historyService.undo(player, 1));
        assertEquals(before, memory.snapshot());
        assertEquals(0, selections.get(id).getMinX(), "undo also puts the selection back");
        assertFalse(historyService.hasUndo(player));
    }

    /** Undo brings an entity back under a new id. The moves before that one must still recognize it. */
    @Test
    void anArmorStandCanBeMovedAgainAndAgainAndFollowedBack() {
        Box box = new Box(0, 64, 0, 9, 68, 0);
        memory.addArmorStand("guard", 0.5, 68, 0.5);
        try (MockedStatic<Bukkit> bukkit = mockStatic(Bukkit.class)) {
            bukkit.when(() -> Bukkit.getEntity(any(UUID.class))).thenAnswer(call -> memory.entity(call.getArgument(0)));
            for (int step = 0; step < 3; step++) {
                edits.move(player, new BulkTransform.Request(memory.world(), Placement.shift(box.shifted(3 * step, 0, 0), 3, 0, 0),
                        false, 1, true, true), false, false, watcher);
                tickUntilIdle();
            }
            for (int round = 0; round < 2; round++) {
                for (int step = 2; step >= 0; step--) {
                    assertEquals(1, historyService.undo(player, 1));
                    assertEquals(List.of("guard " + (3 * step + 0.5) + " 68.0 0.5"), memory.entities());
                }
                for (int step = 1; step <= 3; step++) {
                    assertEquals(1, historyService.redo(player, 1));
                    assertEquals(List.of("guard " + (3 * step + 0.5) + " 68.0 0.5"), memory.entities());
                }
            }
        }
    }

    /** One moves a stand from A to B, the other from B to C, and then both change their minds in turn. */
    @Test
    void twoPlayersWhoMovedTheSameArmorStandDoNotCloneIt() {
        Box box = new Box(0, 64, 0, 9, 68, 0);
        memory.addArmorStand("guard", 0.5, 68, 0.5);
        Player friend = mock(Player.class);
        when(friend.getUniqueId()).thenReturn(UUID.randomUUID());
        try (MockedStatic<Bukkit> bukkit = mockStatic(Bukkit.class)) {
            bukkit.when(() -> Bukkit.getEntity(any(UUID.class))).thenAnswer(call -> memory.entity(call.getArgument(0)));
            edits.move(player, new BulkTransform.Request(memory.world(), Placement.shift(box, 20, 0, 0), false, 1, true, true),
                    false, false, watcher);
            tickUntilIdle();
            edits.move(friend, new BulkTransform.Request(memory.world(), Placement.shift(box.shifted(20, 0, 0), 20, 0, 0),
                    false, 1, true, true), false, false, watcher);
            tickUntilIdle();
            historyService.undo(player, 1);
            historyService.undo(friend, 1);
            historyService.redo(player, 1);
            assertEquals(List.of("guard 20.5 68.0 0.5"), memory.entities());
            historyService.undo(player, 1);
            assertEquals(List.of("guard 0.5 68.0 0.5"), memory.entities());
        }
    }

    @Test
    void onlyOneEditRunsAtATime() {
        move(Placement.shift(WALL, 3, 0, 5), false);
        BulkEdits.Answer second = move(Placement.shift(WALL, 9, 0, 5), false);
        assertEquals(BulkEdits.Start.REFUSED, second.start());
        assertEquals(1, scheduled.size());
    }

    @Test
    void largeEditsAskOnceAndHugeOnesAreRefused() {
        Box large = new Box(0, 0, 0, 99, 49, 99); // 500,000
        assertEquals(BulkEdits.Start.NEEDS_CONFIRMATION, move(Placement.shift(large, 0, 0, 200), false).start());
        assertTrue(scheduled.isEmpty());
        assertEquals(BulkEdits.Start.STARTED, move(Placement.shift(large, 0, 0, 200), true).start());
        edits.stop(id);
        tickUntilIdle();

        Box huge = new Box(0, 0, 0, 999, 99, 100); // 10,100,000
        BulkEdits.Answer answer = move(Placement.shift(huge, 0, 0, 200), true);
        assertEquals(BulkEdits.Start.REFUSED, answer.start());
        assertTrue(answer.message().contains("10,000,000"), answer.message());
    }

    @Test
    void impossibleRequestsAreRefusedWithAReason() {
        assertTrue(move(Placement.shift(WALL, 0, 0, 0), true).message().contains("already"));
        assertTrue(move(Placement.shift(WALL, 30_000_000, 0, 0), true).message().contains("edge of the world"));
        Box buried = new Box(0, MemoryWorld.MIN_Y - 5, 0, 0, 0, 0);
        assertTrue(move(Placement.shift(buried, 5, 0, 0), true).message().contains("build height"));
        assertTrue(scheduled.isEmpty());
    }

    @Test
    void leavingWithLittleLeftFinishesTheMoveOnTheSpot() {
        move(Placement.shift(WALL, 0, 0, 5), false);
        for (int i = 0; i < 3; i++) {
            tick();
        }
        edits.playerLeft(id);

        assertTrue(scheduled.isEmpty());
        assertEquals("gold", memory.inside(4, 65, 5));
        assertEquals("minecraft:air", memory.get(4, 65, 0));
        assertTrue(historyService.hasUndo(player), "it can still be undone after rejoining");
    }

    @Test
    void leavingEarlyInALongMoveLetsItFinishInTheBackground() {
        edits = edits(20, 10);
        historyService.record(id, List.of(new BlockChange(new Location(memory.world(), 0, 64, 5),
                memory.data("minecraft:dirt"), memory.data("minecraft:air"))));
        move(Placement.shift(WALL, 0, 0, 5), false);
        for (int i = 0; i < 3; i++) {
            tick();
        }
        edits.playerLeft(id);

        assertTrue(edits.isBusy(id), "whoever comes back has to wait, or they would build in the middle of it");
        assertFalse(edits.stop(id));
        assertFalse(historyService.hasUndo(player), "undoing what came before would overwrite the new build");
        tickUntilIdle();
        assertFalse(edits.isBusy(id));
        assertTrue(watcher.ended.isEmpty(), "nobody is left to tell");
        assertEquals("gold", memory.inside(4, 65, 5));
        assertEquals("minecraft:air", memory.get(4, 65, 0));
        assertEquals(0, selections.get(id).getMinZ(), "a finished background move must not touch a new selection");
    }

    @Test
    void leavingBeforeAnythingWasWrittenDropsTheMove() {
        Map<String, String> before = memory.snapshot();
        move(Placement.shift(WALL, 0, 0, 5), false);
        tick();
        edits.playerLeft(id);

        assertTrue(scheduled.isEmpty());
        assertEquals(before, memory.snapshot());
    }

    @Test
    void stoppingTheServerFinishesEveryMoveThatHasStartedWriting() {
        edits = edits(20, 10);
        move(Placement.shift(WALL, 0, 0, 5), false);
        for (int i = 0; i < 3; i++) {
            tick();
        }
        edits.finishAll();

        assertTrue(scheduled.isEmpty());
        assertEquals("gold", memory.inside(4, 65, 5));
        assertEquals("minecraft:air", memory.get(4, 65, 0));
        assertTrue(historyService.hasUndo(player));
    }

    @Test
    void stoppingAnEditTakesItBack() {
        // Turning a wall in place is the hard case, because for a while some blocks exist only in the undo record.
        Placement inPlace = new Placement(WALL, 0, 64, 0, 2, false, false, false);
        for (Placement placement : List.of(Placement.shift(WALL, 2, 0, 0), inPlace)) {
            for (int ticks = 1; ticks < 7; ticks++) {
                Map<String, String> before = memory.snapshot();
                watcher.ended.clear();
                move(placement, false);
                for (int i = 0; i < ticks && edits.isBusy(id); i++) {
                    tick();
                }
                if (!edits.isBusy(id)) {
                    historyService.undo(player, 1);
                    continue;
                }
                assertTrue(edits.stop(id));
                assertFalse(edits.stop(id), "it is already on its way back");
                tickUntilIdle();

                assertEquals(List.of(BulkEdits.End.STOPPED), watcher.ended);
                assertEquals(before, memory.snapshot(), placement + " stopped after " + ticks + " ticks");
                assertFalse(historyService.hasUndo(player), "there is nothing left to undo");
            }
        }
        assertEquals(List.of(), memory.scattered());
    }

    @Test
    void anEditBeingTakenBackIsFinishedWhenThePlayerLeavesOrTheServerStops() {
        for (boolean serverStops : new boolean[]{true, false}) {
            edits = edits(20, serverStops ? 1_000 : 5);
            Map<String, String> before = memory.snapshot();
            move(new Placement(WALL, 0, 64, 0, 2, false, false, false), false);
            for (int i = 0; i < 4; i++) {
                tick();
            }
            assertTrue(edits.stop(id));
            if (serverStops) {
                edits.finishAll();
                assertTrue(scheduled.isEmpty());
            } else {
                edits.playerLeft(id);
                tickUntilIdle();
            }
            assertEquals(before, memory.snapshot());
        }
    }

    @Test
    void leavingWhileAnEditIsTakenBackKeepsWhatCanBeUndoneBeforeIt() {
        edits = edits(20, 5);
        historyService.record(id, List.of(new BlockChange(new Location(memory.world(), 0, 64, 5),
                memory.data("minecraft:dirt"), memory.data("minecraft:air"))));
        move(Placement.shift(WALL, 0, 0, 5), false);
        for (int i = 0; i < 4; i++) {
            tick();
        }
        assertTrue(edits.stop(id));
        edits.playerLeft(id);
        tickUntilIdle();
        assertTrue(historyService.hasUndo(player), "the world is as it was, so the older edit still fits");
    }

    @Test
    void anEditThatFailsWithNobodyThereIsTakenBack() {
        edits = edits(20, 5);
        // Striped, so that turning it changes every block.
        for (int x = WALL.minX() + 1; x <= WALL.maxX(); x += 2) {
            for (int y = WALL.minY(); y <= WALL.maxY(); y++) {
                memory.set(x, y, 0, "minecraft:andesite");
            }
        }
        Map<String, String> before = memory.snapshot();
        move(new Placement(WALL, 0, 64, 0, 2, false, false, false), false);
        for (int i = 0; i < 3; i++) {
            tick();
        }
        edits.playerLeft(id);
        int written = memory.writes();
        memory.brokenAfter(5);
        tick();
        assertEquals(5, memory.writes() - written, "it should have failed in the middle");
        memory.repair();
        tickUntilIdle();
        assertEquals(before, memory.snapshot());
    }

    @Test
    void aSelectionMadeDuringTheMoveIsNotReplaced() {
        move(Placement.shift(WALL, 3, 0, 5), false);
        tick();
        select(new Box(50, 70, 50, 51, 71, 51));
        tickUntilIdle();
        assertEquals(50, selections.get(id).getMinX());
        historyService.undo(player, 1);
        assertEquals(0, selections.get(id).getMinX(), "undo shows what it brought back");
    }

    @Test
    void editsShareTheTimeOfATick() {
        Player other = mock(Player.class);
        when(other.getUniqueId()).thenReturn(UUID.randomUUID());
        move(Placement.shift(WALL, 0, 0, 5), false);
        for (int i = 0; i < 2; i++) {
            tick();
        }
        int before = memory.writes();
        tick();
        assertTrue(memory.writes() - before > 10, "one edit alone may use the whole tick");

        edits.move(other, new BulkTransform.Request(memory.world(), Placement.shift(new Box(0, 64, 40, 9, 67, 40), 0, 0, 5),
                false, 1, true, false), false, false, new Watcher());
        before = memory.writes();
        tick();
        assertTrue(memory.writes() - before <= 10, "it gets half of the tick once there are two");
    }

    @Test
    void anUnexpectedFailureIsReportedAndUndoable() {
        Map<String, String> before = memory.snapshot();
        BulkEdits failing = new BulkEdits(plugin, historyService, selections, (task, delay, period) -> {
            scheduled.add(task);
            return () -> scheduled.remove(task);
        }, memory::data, new BulkEdits.Pace(Long.MAX_VALUE, 20, 10));
        failing.move(player, new BulkTransform.Request(memory.brokenAfter(15), Placement.shift(WALL, 0, 0, 5), false, 1,
                true, false), false, false, watcher);
        tickUntilIdle();

        assertEquals(List.of(BulkEdits.End.STOPPED), watcher.ended);
        assertFalse(failing.isBusy(id));
        memory.repair();
        historyService.undo(player, 1);
        assertEquals(before, memory.snapshot());
    }

    private static final class Watcher implements BulkEdits.Observer {
        private final List<BulkEdits.End> ended = new ArrayList<>();

        @Override
        public void progress(long done, long total) {
            assertTrue(done <= total);
        }

        @Override
        public void finished(BulkEdits.End end, long changed, String message) {
            ended.add(end);
            assertFalse(message.isBlank());
        }
    }
}
