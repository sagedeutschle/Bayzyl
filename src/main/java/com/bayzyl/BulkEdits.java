package com.bayzyl;

import com.bayzyl.blender.geometry.Box;
import com.bayzyl.blender.geometry.Placement;
import com.bayzyl.blender.protocol.BlenderProtocol;
import org.bukkit.Bukkit;
import org.bukkit.Location;
import org.bukkit.World;
import org.bukkit.block.data.BlockData;
import org.bukkit.entity.Player;
import org.bukkit.plugin.java.JavaPlugin;
import org.bukkit.scheduler.BukkitTask;

import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.ConcurrentHashMap;
import java.util.function.Function;
import java.util.logging.Level;

/**
 * Runs moves, copies and placed pastes across ticks, one per player.
 *
 * <p>An edit that has started writing ends in one of two ways: it is seen through, or the player stops it and it is
 * taken back. Half a move is worse than either. If the player leaves, a short remainder is finished on the spot and a
 * long one in the background. If the server stops, everything is finished first.
 */
public final class BulkEdits {
    private static final int EDGE_OF_THE_WORLD = 30_000_000;
    private static final long MAX_CHUNKS = 16_384;
    /** The longest a player who leaves may hold up everyone else while their edit is finished. */
    private static final long FINISH_ON_LEAVE_NANOS = 200_000_000L;
    /** The share of free memory one edit may plan to use. */
    private static final double MEMORY_SHARE = 0.4;

    public enum Start {
        STARTED,
        NEEDS_CONFIRMATION,
        REFUSED
    }

    /** @param message why the edit did not start, or what it will do */
    public record Answer(Start start, String message) {
    }

    public enum End {
        DONE,
        STOPPED,
        REFUSED
    }

    public interface Observer {
        void progress(long done, long total);

        void finished(End end, long changed, String message);
    }

    /** How much all edits together may do in one tick, and how much may be finished at once when a player leaves. */
    record Pace(long nanosPerTick, int blocksPerTick, long finishOnLeaveBlocks) {
        static final Pace NORMAL = new Pace(12_000_000L, Integer.MAX_VALUE, 200_000L);

        /** One edit's part when several run at the same time. */
        Pace sharedBy(int edits) {
            return edits <= 1 ? this : new Pace(nanosPerTick == Long.MAX_VALUE ? Long.MAX_VALUE : nanosPerTick / edits,
                    Math.max(1, blocksPerTick / edits), finishOnLeaveBlocks);
        }
    }

    private final JavaPlugin plugin;
    private final HistoryService historyService;
    private final SelectionManager selectionManager;
    private final HistoryService.TickScheduler scheduler;
    private final Function<String, BlockData> parser;
    private final Pace pace;
    private final Map<UUID, Job> jobs = new ConcurrentHashMap<>();

    BulkEdits(JavaPlugin plugin, HistoryService historyService, SelectionManager selectionManager) {
        this(plugin, historyService, selectionManager, (task, delay, period) -> {
            BukkitTask scheduled = Bukkit.getScheduler().runTaskTimer(plugin, task, delay, period);
            return scheduled::cancel;
        }, BulkEdits::parse, Pace.NORMAL);
    }

    BulkEdits(JavaPlugin plugin, HistoryService historyService, SelectionManager selectionManager,
              HistoryService.TickScheduler scheduler, Function<String, BlockData> parser, Pace pace) {
        this.plugin = plugin;
        this.historyService = historyService;
        this.selectionManager = selectionManager;
        this.scheduler = scheduler;
        this.parser = parser;
        this.pace = pace;
    }

    private static BlockData parse(String state) {
        try {
            return Bukkit.createBlockData(state);
        } catch (IllegalArgumentException noSuchState) {
            return null;
        }
    }

    /**
     * Moves the source of the placement, or copies it when the request keeps it.
     *
     * @param trusted skips the second confirmation, for players in admin mode
     */
    Answer move(Player player, BulkTransform.Request request, boolean confirmed, boolean trusted, Observer observer) {
        Placement placement = request.placement();
        if (placement.isIdentity()) {
            return refuse("It is already there.");
        }
        World world = request.world();
        if (placement.source().minY() < world.getMinHeight() || placement.source().maxY() >= world.getMaxHeight()) {
            return refuse("Part of the selection is past the build height. Make it smaller first.");
        }
        return start(player, request, confirmed, trusted, observer, () -> BulkTransform.inWorld(request,
                historyService.globalMask(player.getUniqueId()), parser), request.keepSource() ? "Copied" : "Moved");
    }

    /** Moves or copies a box. See {@link Placement} for what the numbers mean. */
    public Answer move(Player player, World world, Placement placement, boolean keepSource, int copies,
                       boolean includeAir, boolean includeEntities, boolean confirmed, boolean trusted, Observer observer) {
        return move(player, new BulkTransform.Request(world, placement, keepSource, copies, includeAir, includeEntities),
                confirmed, trusted, observer);
    }

    /** Places a clipboard. The placement's source box is the clipboard's size, counted from zero. */
    public Answer paste(Player player, World world, Clipboard clipboard, Placement placement, boolean includeAir,
                        boolean includeEntities, boolean confirmed, boolean trusted, Observer observer) {
        BulkTransform.Request request = new BulkTransform.Request(world, placement, true, 1, includeAir, includeEntities);
        return start(player, request, confirmed, trusted, observer, () -> BulkTransform.fromClipboard(world, clipboard,
                placement, includeAir, includeEntities, historyService.globalMask(player.getUniqueId()), parser), "Pasted");
    }

    /** Also true for a player who left during an edit and came back before it was done. */
    public boolean isBusy(UUID playerId) {
        return jobs.containsKey(playerId);
    }

    /**
     * Stops the player's edit and puts everything back, a little each tick. The observer hears when that is done.
     * Returns false if there is nothing to stop.
     */
    public boolean stop(UUID playerId) {
        Job job = jobs.get(playerId);
        return job != null && job.takeBack();
    }

    void playerLeft(UUID playerId) {
        Job job = jobs.get(playerId);
        if (job != null) {
            job.playerLeft();
        }
    }

    /** Called when the plugin shuts down. */
    void finishAll() {
        RuntimeException failure = null;
        for (Job job : List.copyOf(jobs.values())) {
            try {
                job.finishNow();
            } catch (RuntimeException ex) {
                failure = ex;
            }
        }
        if (failure != null) {
            throw failure;
        }
    }

    private interface EngineFactory {
        BulkTransform create();
    }

    private Answer start(Player player, BulkTransform.Request request, boolean confirmed, boolean trusted,
                         Observer observer, EngineFactory factory, String verb) {
        UUID playerId = player.getUniqueId();
        if (isBusy(playerId)) {
            return refuse("Wait for your current edit to finish.");
        }
        long blocks = request.blocks();
        if (blocks > BlenderProtocol.MAX_EDIT_BLOCKS) {
            return refuse(String.format("That is %,d blocks. The limit for one edit is %,d.", blocks,
                    BlenderProtocol.MAX_EDIT_BLOCKS));
        }
        Box last;
        try {
            last = request.placement().copy(request.copies()).destination();
        } catch (IllegalArgumentException tooFar) {
            return refuse("That reaches past the edge of the world.");
        }
        for (Box box : List.of(request.placement().destination(), last)) {
            if (box.minX() < -EDGE_OF_THE_WORLD || box.maxX() >= EDGE_OF_THE_WORLD || box.minZ() < -EDGE_OF_THE_WORLD
                    || box.maxZ() >= EDGE_OF_THE_WORLD) {
                return refuse("That reaches past the edge of the world.");
            }
        }
        long chunks = ((last.maxX() >> 4) - (last.minX() >> 4) + 1L) * ((last.maxZ() >> 4) - (last.minZ() >> 4) + 1L)
                * request.copies();
        if (chunks > MAX_CHUNKS) {
            return refuse(String.format("That covers %,d chunks. The limit for one edit is %,d.", chunks, MAX_CHUNKS));
        }
        // Two bytes a block to hold the source, and twelve for each block an undo has to remember.
        long bytes = request.placement().source().volume() * 2 + blocks * 12 * (request.keepSource() ? 1 : 2);
        Runtime runtime = Runtime.getRuntime();
        long free = runtime.maxMemory() - runtime.totalMemory() + runtime.freeMemory();
        if (bytes > free * MEMORY_SHARE) {
            return refuse(String.format("The server is low on memory. This needs about %,d MB and %,d MB are free.",
                    bytes / 1_000_000, free / 1_000_000));
        }
        if (blocks > BlenderProtocol.CONFIRM_ABOVE_BLOCKS && !confirmed && !trusted) {
            return new Answer(Start.NEEDS_CONFIRMATION, String.format("That is %,d blocks. Place it again to go ahead.", blocks));
        }
        Job job = new Job(playerId, player.getName(), factory.create(), request.world(), observer, verb);
        jobs.put(playerId, job);
        job.handle = scheduler.scheduleRepeating(job, 1L, 1L);
        return new Answer(Start.STARTED, String.format("Working on %,d blocks.", blocks));
    }

    private static Answer refuse(String reason) {
        return new Answer(Start.REFUSED, reason);
    }

    private final class Job implements Runnable {
        private final UUID playerId;
        private final String playerName;
        private final BulkTransform engine;
        private final World world;
        private final Observer observer;
        private final String verb;
        private final SelectionSnapshot selectionBefore;
        private final long selectionRevision;
        private HistoryService.TaskHandle handle;
        /** Set once the player has stopped the edit. From then on it only runs backwards. */
        private Rollback rollback;
        private boolean playerGone;
        private boolean ended;
        private int ticks;

        Job(UUID playerId, String playerName, BulkTransform engine, World world, Observer observer, String verb) {
            this.playerId = playerId;
            this.playerName = playerName;
            this.engine = engine;
            this.world = world;
            this.observer = observer;
            this.verb = verb;
            this.selectionBefore = SelectionSnapshot.from(selectionManager.get(playerId));
            this.selectionRevision = selectionManager.revision(playerId);
        }

        @Override
        public void run() {
            if (ended) {
                return;
            }
            Pace share = pace.sharedBy(jobs.size());
            long deadline = share.nanosPerTick() == Long.MAX_VALUE ? Long.MAX_VALUE : System.nanoTime() + share.nanosPerTick();
            work(deadline, share.blocksPerTick());
            if (!ended && !playerGone && ++ticks % 4 == 0) {
                if (rollback == null) {
                    observer.progress(engine.done(), engine.total());
                } else {
                    observer.progress(rollback.remaining(), Math.max(1, engine.changed()));
                }
            }
        }

        private void work(long deadline, int blocks) {
            try {
                if (rollback == null) {
                    engine.step(deadline, blocks);
                } else if (rollback.step(deadline, blocks)) {
                    end();
                    tell(End.STOPPED, 0, "Stopped. Everything is back where it was.");
                }
            } catch (Throwable failure) {
                fail(failure);
                return;
            }
            if (rollback == null) {
                settle();
            }
        }

        /** Does everything that is left at once. */
        void finishNow() {
            if (rollback == null && engine.untouched() && engine.done() < engine.total()) {
                end();
                return;
            }
            while (!ended) {
                work(Long.MAX_VALUE, Integer.MAX_VALUE);
            }
        }

        void playerLeft() {
            if (rollback == null && engine.untouched()) {
                end();
                return;
            }
            long left = rollback == null ? engine.remaining() : rollback.remaining();
            if (left <= pace.finishOnLeaveBlocks()) {
                // Few blocks can still mean many chunks, and loading those takes far longer.
                long deadline = System.nanoTime() + FINISH_ON_LEAVE_NANOS;
                while (!ended && System.nanoTime() - deadline < 0) {
                    work(deadline, Integer.MAX_VALUE);
                }
            }
            if (!ended) {
                playerGone = true;
                if (rollback == null) {
                    // This edit is not kept across visits. Older ones only make sense on top of it, so undoing them
                    // after coming back would write old terrain over the new build.
                    historyService.clearPlayerHistory(playerId);
                }
            }
        }

        boolean takeBack() {
            if (rollback != null || playerGone) {
                return false;
            }
            if (engine.untouched()) {
                end();
                tell(End.STOPPED, 0, "Stopped. Nothing had changed yet.");
            } else {
                rollback = new Rollback(engine.changes(), List.copyOf(engine.entityChanges()));
            }
            return true;
        }

        private void settle() {
            switch (engine.state()) {
                case WORKING -> {
                }
                case REFUSED -> {
                    end();
                    tell(End.REFUSED, 0, engine.refusal());
                }
                case DONE -> {
                    end();
                    if (playerGone) {
                        return;
                    }
                    Box result = engine.result();
                    Selection after = new Selection(new Location(world, result.minX(), result.minY(), result.minZ()),
                            new Location(world, result.maxX(), result.maxY(), result.maxZ()), SelectionType.CUBOID);
                    // The selection goes along with the build, unless the player has marked something else by now.
                    boolean follow = selectionManager.revision(playerId) == selectionRevision;
                    record(follow ? SelectionSnapshot.from(after) : null);
                    if (follow) {
                        selectionManager.setCuboid(playerId, after.getPos1(), after.getPos2());
                    }
                    tell(End.DONE, engine.changed(), summary());
                }
            }
        }

        private String summary() {
            StringBuilder text = new StringBuilder(String.format("%s. %,d blocks changed.", verb, engine.changed()));
            if (engine.trimmed() > 0) {
                text.append(String.format(" %,d past the build height were left out.", engine.trimmed()));
            }
            if (engine.heldBack() > 0) {
                text.append(String.format(" Your global mask held back %,d.", engine.heldBack()));
            }
            if (engine.lostEntities() > 0) {
                text.append(String.format(" %,d entities did not fit there.", engine.lostEntities()));
            }
            return text.toString();
        }

        /** Whatever was written stays, so nothing is lost if putting it back would fail as well. Undo can try later. */
        private void fail(Throwable failure) {
            plugin.getLogger().log(Level.SEVERE, "An edit by " + playerName + " stopped after " + engine.changed()
                    + " blocks", failure);
            if (playerGone && rollback == null && !engine.untouched()) {
                // Nobody is there to undo it later.
                rollback = new Rollback(engine.changes(), List.copyOf(engine.entityChanges()));
                return;
            }
            end();
            if (!playerGone) {
                record(null);
            }
            tell(End.STOPPED, engine.changed(), "The server hit an error and stopped early. Undo puts back what was done.");
        }

        private void record(SelectionSnapshot selectionAfter) {
            if (!engine.untouched()) {
                historyService.record(playerId, engine.changes(), engine.entityChanges(), selectionBefore, selectionAfter);
            }
        }

        private void tell(End end, long changed, String message) {
            if (!playerGone) {
                observer.finished(end, changed, message);
            }
        }

        private void end() {
            ended = true;
            if (handle != null) {
                handle.cancel();
            }
            jobs.remove(playerId, this);
        }
    }
}
