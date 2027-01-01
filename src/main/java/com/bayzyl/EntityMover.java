package com.bayzyl;

import com.bayzyl.blender.geometry.Box;
import com.bayzyl.blender.geometry.Placement;
import org.bukkit.Chunk;
import org.bukkit.Location;
import org.bukkit.World;
import org.bukkit.entity.Entity;
import org.bukkit.entity.LeashHitch;

import java.util.ArrayList;
import java.util.HashSet;
import java.util.List;
import java.util.Set;
import java.util.UUID;

/**
 * Takes the item frames, paintings, armor stands and loose items of a build along with it. Every call deals with one
 * chunk or one entity, because loading a chunk can take a while.
 */
final class EntityMover {
    private final World world;
    private final Box from;
    private final Selection selection;
    private final int firstChunkX;
    private final int firstChunkZ;
    private final int chunksWide;
    private final int chunks;
    private final List<ClipboardEntity> passengers = new ArrayList<>();
    private final List<EntityChange> changes = new ArrayList<>();
    private final Set<UUID> taken = new HashSet<>();
    private int nextChunk;
    private int found;
    private int placed;
    private int lost;

    EntityMover(World world, Box from) {
        this.world = world;
        this.from = from;
        this.selection = new Selection(new Location(world, from.minX(), from.minY(), from.minZ()),
                new Location(world, from.maxX(), from.maxY(), from.maxZ()), SelectionType.CUBOID);
        // A frame on the outside of a wall stands one block away from it, which may be in the next chunk.
        this.firstChunkX = from.minX() - 1 >> 4;
        this.firstChunkZ = from.minZ() - 1 >> 4;
        this.chunksWide = (from.maxX() + 1 >> 4) - firstChunkX + 1;
        this.chunks = chunksWide * ((from.maxZ() + 1 >> 4) - firstChunkZ + 1);
    }

    /** Adds entities that are already in hand, such as those of a clipboard. */
    void add(List<ClipboardEntity> entities) {
        passengers.addAll(entities);
        found += entities.size();
    }

    /** Counts the entities in the next chunk. Returns false when all chunks have been seen. */
    boolean countNext() {
        Chunk chunk = nextChunk();
        if (chunk == null) {
            return false;
        }
        for (Entity entity : chunk.getEntities()) {
            if (comesAlong(entity)) {
                found++;
            }
        }
        return true;
    }

    int found() {
        return found;
    }

    /**
     * Collects the entities in the next chunk. Returns false when all chunks have been seen.
     *
     * @param remove whether they leave their old place
     */
    boolean takeNext(boolean remove) {
        Chunk chunk = nextChunk();
        if (chunk == null) {
            return false;
        }
        Location corner = new Location(world, from.minX(), from.minY(), from.minZ());
        for (Entity entity : chunk.getEntities()) {
            take(entity, corner, remove);
        }
        return true;
    }

    private void take(Entity entity, Location corner, boolean remove) {
        if (!comesAlong(entity) || !taken.add(entity.getUniqueId())) {
            return;
        }
        if (remove) {
            // Riders that come along go first, because without their seat the server sets them down somewhere beside it.
            // The others get off. With them in its snapshot, undoing this would clone them along with their seat.
            List.copyOf(entity.getPassengers()).forEach(rider -> take(rider, corner, true));
            entity.eject();
        }
        ClipboardEntity copy = ClipboardEntity.from(entity, corner);
        if (!copy.canSpawn()) {
            return;
        }
        passengers.add(copy);
        if (remove) {
            changes.add(EntityChange.deleted(copy, corner, entity));
            EntityContents.discard(entity);
        }
    }

    /** Puts the next entity down. Returns false when all of them stand in every copy. */
    boolean placeNext(Placement placement, int copies) {
        if (passengers.isEmpty() || placed == passengers.size() * copies) {
            return false;
        }
        Placement at = placement.copy(placed / passengers.size() + 1);
        ClipboardEntity entity = turned(passengers.get(placed % passengers.size()), at);
        placed++;
        Location corner = new Location(world, at.destX(from.minX(), from.minZ()), at.destY(from.minY()),
                at.destZ(from.minX(), from.minZ()));
        try {
            Location spot = entity.position(corner);
            world.getChunkAt(spot.getBlockX() >> 4, spot.getBlockZ() >> 4);
            Entity put = entity.spawn(world, corner);
            if (!put.getPassengers().isEmpty()) {
                // The riders of its snapshot are clones. Whoever comes along is put down separately.
                removeRiders(put);
                entity = ClipboardEntity.from(put, corner);
            }
            changes.add(EntityChange.created(entity, corner, put));
        } catch (RuntimeException noRoom) {
            // One stubborn entity must not leave the build half moved. Undo brings it back where it was.
            lost++;
        }
        return true;
    }

    private static void removeRiders(Entity seat) {
        for (Entity rider : List.copyOf(seat.getPassengers())) {
            removeRiders(rider);
            rider.remove();
        }
    }

    /** How many entities could not be put down. */
    int lost() {
        return lost;
    }

    List<EntityChange> changes() {
        return changes;
    }

    /** The knot of a lead is not taken. It has no snapshot, and the game removes it once its fence is gone. */
    private boolean comesAlong(Entity entity) {
        return !(entity instanceof LeashHitch) && EditUtil.comesWith(entity, selection);
    }

    private Chunk nextChunk() {
        if (nextChunk == chunks) {
            nextChunk = 0;
            return null;
        }
        Chunk chunk = world.getChunkAt(firstChunkX + nextChunk % chunksWide, firstChunkZ + nextChunk / chunksWide);
        nextChunk++;
        return chunk;
    }

    private static ClipboardEntity turned(ClipboardEntity entity, Placement placement) {
        ClipboardEntity turned = entity;
        if (placement.flipX()) {
            turned = turned.flip("x");
        }
        if (placement.flipY()) {
            turned = turned.flip("y");
        }
        if (placement.flipZ()) {
            turned = turned.flip("z");
        }
        return placement.quarterTurns() == 0 ? turned : turned.rotateY(placement.quarterTurns() * 90);
    }
}
