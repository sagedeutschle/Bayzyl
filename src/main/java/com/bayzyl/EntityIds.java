package com.bayzyl;

import java.util.LinkedHashMap;
import java.util.Map;
import java.util.UUID;

/**
 * Knows which entity is which across undo and redo. Bringing an entity back creates a new one with an id of its own, but
 * other changes may still remember the old id. If they could not find it any more, undoing two moves of the same armor
 * stand would leave a second one standing halfway.
 */
final class EntityIds {
    /** Far more than anybody undoes in a row. Forgetting the oldest only means that an entity too many may stay. */
    private static final int REMEMBERED = 50_000;
    private static final Map<UUID, UUID> SUCCESSORS = new LinkedHashMap<>() {
        @Override
        protected boolean removeEldestEntry(Map.Entry<UUID, UUID> eldest) {
            return size() > REMEMBERED;
        }
    };

    private EntityIds() {
    }

    /** An entity is back under another id. */
    static void changed(UUID before, UUID now) {
        if (before != null) {
            SUCCESSORS.put(before, now);
        }
    }

    /** The id by which the entity goes today. */
    static UUID current(UUID id) {
        UUID current = id;
        for (UUID next = SUCCESSORS.get(id); next != null; next = SUCCESSORS.get(next)) {
            current = next;
        }
        return current;
    }
}
