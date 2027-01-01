package com.bayzyl;

import org.bukkit.Location;
import org.bukkit.Bukkit;
import org.bukkit.World;
import org.bukkit.entity.Entity;

import java.util.UUID;

public final class EntityChange {
    public enum Kind {
        CREATE,
        DELETE
    }

    private final Kind kind;
    private final ClipboardEntity entity;
    private final Location location;
    /** The entity's id when this change last dealt with it. Null when that is not known. */
    private UUID liveEntityId;

    private EntityChange(Kind kind, ClipboardEntity entity, Location location, UUID liveEntityId) {
        this.kind = kind;
        this.entity = entity;
        this.location = location;
        this.liveEntityId = liveEntityId;
    }

    public static EntityChange created(ClipboardEntity entity, Location location, Entity liveEntity) {
        return new EntityChange(Kind.CREATE, entity, location.clone(), liveEntity == null ? null : liveEntity.getUniqueId());
    }

    /** @param removed the entity that leaves the world */
    public static EntityChange deleted(ClipboardEntity entity, Location location, Entity removed) {
        return new EntityChange(Kind.DELETE, entity, location.clone(), removed.getUniqueId());
    }

    public static EntityChange restored(Kind kind, ClipboardEntity entity, Location location, UUID liveEntityId) {
        return new EntityChange(kind, entity, location.clone(), liveEntityId);
    }

    public void undo() {
        if (kind == Kind.CREATE) {
            removeLiveEntity();
        } else {
            bringBack();
        }
    }

    public void redo() {
        if (kind == Kind.CREATE) {
            bringBack();
        } else {
            removeLiveEntity();
        }
    }

    private void bringBack() {
        UUID last = getLiveEntityId();
        if (last != null && Bukkit.getEntity(last) != null) {
            // It is there already. Somebody who moved it after this change has undone that.
            liveEntityId = last;
            return;
        }
        liveEntityId = entity.spawn(requireWorld(), location).getUniqueId();
        EntityIds.changed(last, liveEntityId);
    }

    private void removeLiveEntity() {
        if (liveEntityId == null) {
            return;
        }
        liveEntityId = EntityIds.current(liveEntityId);
        Entity existing = Bukkit.getEntity(liveEntityId);
        if (existing != null) {
            EntityContents.discard(existing, entity);
        }
    }

    private World requireWorld() {
        World world = location.getWorld();
        if (world == null) {
            throw new IllegalStateException("Entity change world is unavailable.");
        }
        return world;
    }

    public Kind getKind() {
        return kind;
    }

    public ClipboardEntity getEntity() {
        return entity;
    }

    public Location getLocation() {
        return location.clone();
    }

    /** Where the entity itself stands. {@link #getLocation()} is the corner its build is measured from. */
    Location position() {
        return entity.position(location);
    }

    public UUID getLiveEntityId() {
        return liveEntityId == null ? null : EntityIds.current(liveEntityId);
    }
}
