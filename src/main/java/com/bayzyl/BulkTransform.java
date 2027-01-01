package com.bayzyl;

import com.bayzyl.blender.geometry.Box;
import com.bayzyl.blender.geometry.Placement;
import com.bayzyl.blender.geometry.StateTransform;
import org.bukkit.World;
import org.bukkit.block.Block;
import org.bukkit.block.BlockState;
import org.bukkit.block.data.BlockData;

import java.util.List;
import java.util.function.Function;

/**
 * Moves, copies or pastes a box of blocks a little at a time, so a large build does not hold up the server.
 *
 * <p>It works in order: read the whole source into memory, write every destination block, move the entities, and only
 * then clear what is left of the source. A plain move that overlaps itself starts from the side it moves towards, so
 * even if the server dies halfway no block existed only in memory. Turning a build in place is the exception, because
 * its blocks swap positions in circles. Undo covers both.
 *
 * <p>If the player has a global mask, a move first checks that the mask allows all of it. Doing the allowed part would
 * clear blocks that never arrived.
 */
final class BulkTransform {
    /** Bayzyl's existing ceiling for entities in one paste. */
    static final int MAX_ENTITIES = 1_000;

    enum State {
        WORKING,
        DONE,
        REFUSED
    }

    /**
     * @param copies     how many copies in a line. A move makes one
     * @param includeAir whether air in the source replaces blocks at the destination
     */
    record Request(World world, Placement placement, boolean keepSource, int copies, boolean includeAir,
                   boolean includeEntities) {
        long blocks() {
            long volume = placement.source().volume();
            return volume > Long.MAX_VALUE / copies ? Long.MAX_VALUE : volume * copies;
        }
    }

    /** Where the blocks come from: the world itself, or a clipboard. */
    private interface Source {
        BlockData state(int x, int y, int z);

        /** What a block of the given state holds, or null. */
        BlockState contents(int x, int y, int z, BlockData state);
    }

    /** In this order, except that {@link #TAKE_ENTITIES} comes before {@link #WRITE} where a move overlaps itself. */
    private enum Phase {
        READ,
        COUNT_ENTITIES,
        CHECK_MASK,
        WRITE,
        TAKE_ENTITIES,
        PLACE_ENTITIES,
        CLEAR
    }

    private final Request request;
    private final Box from;
    private final Source source;
    private final BlockMask mask;
    private final Function<String, BlockData> parser;
    private final BlockBuffer buffer;
    private final CompactChangeList.Builder changes;
    private final EntityMover entities;
    private final BlockContents contents = new BlockContents();
    private final int minY;
    private final int maxY;
    private final long total;

    private Phase phase = Phase.READ;
    private State state = State.WORKING;
    private BoxCursor cursor;
    private int copy;
    private Placement target;
    private boolean entitiesTaken;
    private BlockData air;
    private long done;
    private long trimmed;
    private long heldBack;
    private String refusal = "";
    private int lastChunkX = Integer.MIN_VALUE;
    private int lastChunkZ = Integer.MIN_VALUE;
    private boolean checkClock;

    private BulkTransform(Request request, Source source, BlockMask mask, Function<String, BlockData> parser) {
        this.request = request;
        this.from = request.placement().source();
        this.source = source;
        this.mask = mask == null || mask.isAny() ? null : mask;
        this.parser = parser;
        this.buffer = new BlockBuffer(Math.toIntExact(from.volume()));
        this.changes = new CompactChangeList.Builder(request.world());
        this.entities = new EntityMover(request.world(), from);
        this.minY = request.world().getMinHeight();
        this.maxY = request.world().getMaxHeight() - 1;
        this.total = from.volume() * (1 + request.copies() + (request.keepSource() ? 0 : this.mask == null ? 1 : 2));
        this.cursor = new BoxCursor(from, false, false, false);
    }

    /**
     * Moves or copies blocks within a world.
     *
     * @param mask   limits which existing blocks may be replaced, or null
     * @param parser turns block state text into block data, or returns null if the game has no such state
     */
    static BulkTransform inWorld(Request request, BlockMask mask, Function<String, BlockData> parser) {
        return new BulkTransform(request, new WorldSource(request.world()), mask, parser);
    }

    /** Places a clipboard. The placement's source box counts from zero, not from the clipboard's own offsets. */
    static BulkTransform fromClipboard(World world, Clipboard clipboard, Placement placement, boolean includeAir,
                                       boolean includeEntities, BlockMask mask, Function<String, BlockData> parser) {
        BulkTransform paste = new BulkTransform(new Request(world, placement, true, 1, includeAir, includeEntities),
                new ClipboardSource(clipboard), mask, parser);
        paste.entitiesTaken = true;
        if (includeEntities && clipboard.getEntities() != null) {
            paste.entities.add(clipboard.getEntities().stream().map(entity -> entity.translate(-clipboard.getMinOffsetX(),
                    -clipboard.getMinOffsetY(), -clipboard.getMinOffsetZ())).toList());
        }
        return paste;
    }

    /** Works until the clock passes {@code deadline} (from {@link System#nanoTime()}) or enough blocks are handled. */
    State step(long deadline, int maximumBlocks) {
        for (int handled = 0; state == State.WORKING && handled < maximumBlocks; handled++) {
            if (checkClock || (handled & 63) == 63) {
                checkClock = false;
                if (deadline != Long.MAX_VALUE && System.nanoTime() - deadline >= 0) {
                    return state;
                }
            }
            switch (phase) {
                case READ -> read();
                case COUNT_ENTITIES -> countEntities();
                case CHECK_MASK -> checkMask();
                case WRITE -> write();
                case TAKE_ENTITIES -> takeEntities();
                case PLACE_ENTITIES -> placeEntities();
                case CLEAR -> clear();
            }
        }
        return state;
    }

    State finish() {
        while (state == State.WORKING) {
            step(Long.MAX_VALUE, Integer.MAX_VALUE);
        }
        return state;
    }

    State state() {
        return state;
    }

    /** True while the world is exactly as it was before the edit. */
    boolean untouched() {
        return changes.size() == 0 && entities.changes().isEmpty();
    }

    long done() {
        return state == State.DONE ? total : done;
    }

    long total() {
        return total;
    }

    long remaining() {
        return total - done();
    }

    List<BlockChange> changes() {
        return changes.build();
    }

    int changed() {
        return changes.size();
    }

    List<EntityChange> entityChanges() {
        return entities.changes();
    }

    /** Entities that could not be put down at the destination. */
    int lostEntities() {
        return entities.lost();
    }

    /** Blocks of a copy or paste that fell outside the build height. */
    long trimmed() {
        return trimmed;
    }

    /** Blocks the player's global mask did not allow to be replaced. */
    long heldBack() {
        return heldBack;
    }

    String refusal() {
        return refusal;
    }

    /** Where the build ended up, or the last copy of it. */
    Box result() {
        return request.placement().copy(request.copies()).destination();
    }

    private void read() {
        if (!cursor.next()) {
            finishReading();
            return;
        }
        int x = cursor.x();
        int y = cursor.y();
        int z = cursor.z();
        loadChunk(x, z);
        BlockData found = source.state(x, y, z);
        buffer.set(index(x, y, z), found, found == null ? null : source.contents(x, y, z, found));
        done++;
    }

    private void finishReading() {
        Placement placement = request.placement();
        air = parser.apply("minecraft:air");
        buffer.prepare(before -> turned(before, placement));
        if (!request.keepSource()) {
            long lost = blocksOutsideTheWorld(placement);
            if (lost > 0) {
                refuse("That would push " + String.format("%,d", lost) + " blocks past the build height.");
                return;
            }
        }
        if (request.includeEntities() && !entitiesTaken) {
            phase = Phase.COUNT_ENTITIES;
        } else {
            startOnceEntitiesAreCounted();
        }
    }

    private void countEntities() {
        checkClock = true;
        if (!entities.countNext()) {
            startOnceEntitiesAreCounted();
        }
    }

    private void startOnceEntitiesAreCounted() {
        if ((long) entities.found() * request.copies() > MAX_ENTITIES) {
            refuse("That holds " + entities.found() + " entities. The limit for one edit is " + MAX_ENTITIES + ".");
        } else if (mask != null && !request.keepSource()) {
            phase = Phase.CHECK_MASK;
            cursor = new BoxCursor(from, false, false, false);
        } else {
            startWriting();
        }
    }

    private void checkMask() {
        if (!cursor.next()) {
            if (heldBack > 0) {
                refuse(String.format("Your global mask holds back %,d blocks of this move. Turn it off with /gmask and try again.", heldBack));
            } else {
                startWriting();
            }
            return;
        }
        done++;
        int x = cursor.x();
        int y = cursor.y();
        int z = cursor.z();
        int id = buffer.id(index(x, y, z));
        if (id == BlockBuffer.SKIP) {
            return;
        }
        Placement placement = request.placement();
        boolean leaves = !buffer.isAir(id) && !placement.destination().contains(x, y, z);
        if (leaves && !mask.matches(buffer.material(id)) || !mayLand(id, placement.destX(x, z), placement.destY(y), placement.destZ(x, z))) {
            heldBack++;
        }
    }

    private boolean mayLand(int id, int x, int y, int z) {
        if (y < minY || y > maxY || isSkippedAir(id, x, y, z)) {
            return true;
        }
        loadChunk(x, z);
        BlockData before = request.world().getBlockAt(x, y, z).getBlockData();
        return before.equals(buffer.placed(id)) || mask.matches(before.getMaterial());
    }

    /** Skipped air must not leave the old build showing where a move slides over itself. */
    private boolean isSkippedAir(int id, int x, int y, int z) {
        return buffer.isAir(id) && !request.includeAir() && (request.keepSource() || !from.contains(x, y, z));
    }

    private void startWriting() {
        // Where the build slides over itself, frames and stands must leave before their supports are replaced.
        // Those on an outer wall stand one block outside the box.
        if (request.includeEntities() && !entitiesTaken && !request.keepSource()
                && from.grown(1).overlaps(request.placement().destination())) {
            phase = Phase.TAKE_ENTITIES;
            return;
        }
        phase = Phase.WRITE;
        startCopy(1);
    }

    private void takeEntities() {
        checkClock = true;
        if (entities.takeNext(!request.keepSource())) {
            return;
        }
        entitiesTaken = true;
        if (copy == 0) {
            startWriting();
        } else {
            phase = Phase.PLACE_ENTITIES;
        }
    }

    private void placeEntities() {
        checkClock = true;
        if (entities.placeNext(request.placement(), request.copies())) {
            return;
        }
        if (request.keepSource()) {
            state = State.DONE;
        } else {
            phase = Phase.CLEAR;
            cursor = new BoxCursor(from, false, false, false);
        }
    }

    private BlockData turned(BlockData before, Placement placement) {
        String text = before.getAsString();
        String wanted = StateTransform.apply(text, placement.quarterTurns(), placement.flipX(), placement.flipY(),
                placement.flipZ(), candidate -> parser.apply(candidate) != null);
        BlockData after = wanted.equals(text) ? null : parser.apply(wanted);
        return after == null ? before : after;
    }

    private long blocksOutsideTheWorld(Placement placement) {
        long lost = 0;
        for (int y = from.minY(); y <= from.maxY(); y++) {
            int lands = placement.destY(y);
            if (lands >= minY && lands <= maxY) {
                continue;
            }
            for (int z = from.minZ(); z <= from.maxZ(); z++) {
                for (int x = from.minX(); x <= from.maxX(); x++) {
                    int id = buffer.id(index(x, y, z));
                    if (id != BlockBuffer.SKIP && !buffer.isAir(id)) {
                        lost++;
                    }
                }
            }
        }
        return lost;
    }

    private void startCopy(int number) {
        copy = number;
        target = request.placement().copy(number);
        // Every step of a line of copies goes the same way as the first, so the comparison is always with the source.
        cursor = new BoxCursor(target.destination(), target.destX() > from.minX(), target.destY() > from.minY(),
                target.destZ() > from.minZ());
    }

    private void write() {
        if (!cursor.next()) {
            if (copy < request.copies()) {
                startCopy(copy + 1);
                return;
            }
            phase = request.includeEntities() && !entitiesTaken ? Phase.TAKE_ENTITIES : Phase.PLACE_ENTITIES;
            return;
        }
        done++;
        int x = cursor.x();
        int y = cursor.y();
        int z = cursor.z();
        int index = index(target.sourceX(x, z), target.sourceY(y), target.sourceZ(x, z));
        int id = buffer.id(index);
        if (id == BlockBuffer.SKIP || isSkippedAir(id, x, y, z)) {
            return;
        }
        if (y < minY || y > maxY) {
            if (!buffer.isAir(id)) {
                trimmed++;
            }
            return;
        }
        put(x, y, z, buffer.placed(id), buffer.contents(index));
    }

    private void clear() {
        if (!cursor.next()) {
            state = State.DONE;
            return;
        }
        done++;
        int x = cursor.x();
        int y = cursor.y();
        int z = cursor.z();
        int id = buffer.id(index(x, y, z));
        if (target.destination().contains(x, y, z) || buffer.isAir(id)) {
            return;
        }
        // If somebody has built something else here since it was read, that is not ours to clear.
        if (request.world().getBlockAt(x, y, z).getType() == buffer.material(id)) {
            put(x, y, z, air, null);
        }
    }

    private void put(int x, int y, int z, BlockData after, BlockState inside) {
        loadChunk(x, z);
        Block block = request.world().getBlockAt(x, y, z);
        BlockData before = block.getBlockData();
        BlockState old = contents.of(block, before);
        if (inside == null && old == null && before.equals(after)) {
            return;
        }
        if (mask != null && !mask.matches(before.getMaterial())) {
            heldBack++;
            return;
        }
        // What a moved block held when it was read has gone along with it. Anything added since is dropped here.
        BlockState known = old != null && !request.keepSource() && from.contains(x, y, z)
                ? buffer.contents(index(x, y, z)) : old;
        // Recorded first, so that undo covers this block even if the server fails while it is being replaced.
        changes.add(x, y, z, before, after, known, inside);
        if (old != null) {
            BlockContents.discard(block, known);
        }
        block.setBlockData(after, false);
        if (inside != null) {
            BlockState placed = inside.copy(block.getLocation());
            placed.setBlockData(after.clone());
            placed.update(true, false);
        }
    }

    private void refuse(String reason) {
        refusal = reason;
        state = State.REFUSED;
    }

    private int index(int x, int y, int z) {
        return ((y - from.minY()) * from.sizeZ() + z - from.minZ()) * from.sizeX() + x - from.minX();
    }

    private void loadChunk(int x, int z) {
        int chunkX = x >> 4;
        int chunkZ = z >> 4;
        if (chunkX == lastChunkX && chunkZ == lastChunkZ || source instanceof ClipboardSource && phase == Phase.READ) {
            return;
        }
        lastChunkX = chunkX;
        lastChunkZ = chunkZ;
        if (!request.world().isChunkLoaded(chunkX, chunkZ)) {
            request.world().getChunkAt(chunkX, chunkZ);
        }
        // Loading can take far longer than a block, so look at the clock before going on.
        checkClock = true;
    }

    private static final class WorldSource implements Source {
        private final World world;
        private final BlockContents contents = new BlockContents();

        WorldSource(World world) {
            this.world = world;
        }

        @Override
        public BlockData state(int x, int y, int z) {
            return world.getBlockAt(x, y, z).getBlockData();
        }

        @Override
        public BlockState contents(int x, int y, int z, BlockData state) {
            return contents.of(world.getBlockAt(x, y, z), state);
        }
    }

    private static final class ClipboardSource implements Source {
        private final Clipboard clipboard;

        ClipboardSource(Clipboard clipboard) {
            this.clipboard = clipboard;
        }

        @Override
        public BlockData state(int x, int y, int z) {
            return clipboard.get(x, y, z);
        }

        @Override
        public BlockState contents(int x, int y, int z, BlockData state) {
            return clipboard.getState(x, y, z);
        }
    }
}
