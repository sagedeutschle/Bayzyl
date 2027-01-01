package com.bayzyl;

import com.bayzyl.testsupport.MemoryWorld;
import org.bukkit.plugin.java.JavaPlugin;

import java.util.ArrayList;
import java.util.List;
import java.util.logging.Logger;

import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

/** Large edits over an in-memory world, with ticks that happen when a test says so. */
public final class BulkEditsFixture {
    private final List<Runnable> scheduled = new ArrayList<>();
    private final BulkEdits edits;

    public BulkEditsFixture(SelectionManager selections, MemoryWorld memory) {
        JavaPlugin plugin = mock(JavaPlugin.class);
        when(plugin.getLogger()).thenReturn(Logger.getAnonymousLogger());
        HistoryService history = new HistoryService(new EditHistory(), selections,
                mock(PersistentEditHistoryService.class), plugin);
        edits = new BulkEdits(plugin, history, selections, (task, delay, period) -> {
            scheduled.add(task);
            return () -> scheduled.remove(task);
        }, memory::data, new BulkEdits.Pace(Long.MAX_VALUE, 25, 1_000));
    }

    public BulkEdits edits() {
        return edits;
    }

    public void tick() {
        List.copyOf(scheduled).forEach(Runnable::run);
    }

    public void tickUntilIdle() {
        for (int i = 0; i < 10_000 && !scheduled.isEmpty(); i++) {
            tick();
        }
        if (!scheduled.isEmpty()) {
            throw new AssertionError("the edit never ended");
        }
    }
}
