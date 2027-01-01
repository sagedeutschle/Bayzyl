package com.bayzyl;

import org.bukkit.entity.Boat;
import org.bukkit.entity.Entity;
import org.bukkit.entity.ItemFrame;
import org.bukkit.inventory.InventoryHolder;

/** Takes recorded entities out of the world without leaving a second copy of what they hold. */
final class EntityContents {
    private EntityContents() {
    }

    /** Removes an entity whose contents are all safe elsewhere. */
    static void discard(Entity entity) {
        if (entity instanceof ItemFrame frame) {
            frame.setItemDropChance(0.0f);
        }
        if (entity instanceof InventoryHolder vehicle) {
            // The server scatters what is in a chest minecart or a chest boat as soon as something removes it.
            vehicle.getInventory().clear();
        }
        if (entity instanceof Boat boat && boat.isLeashed()) {
            // Its lead would drop as well, although the boat that takes its place brings one along.
            boat.setLeashHolder(null);
        }
        entity.remove();
    }

    /**
     * Removes an entity some time after it was recorded.
     *
     * @param known what was recorded. Items that somebody has put in since are dropped, because they would be lost
     */
    static void discard(Entity entity, ClipboardEntity known) {
        if (entity instanceof InventoryHolder) {
            BlockContents.dropAdded(entity, known.recorded(entity.getWorld()), entity.getLocation());
        }
        discard(entity);
    }
}
