package com.bayzyl;

import java.util.List;

/**
 * Takes an unfinished edit back, newest change first and a little at a time. Entities that were put down go before the
 * blocks they may hang on, and entities that were picked up return once their blocks are back.
 */
final class Rollback {
    private final List<BlockChange> blocks;
    private final List<EntityChange> entities;
    private int entity;
    private int block;
    private boolean respawning;

    Rollback(List<BlockChange> blocks, List<EntityChange> entities) {
        this.blocks = blocks;
        this.entities = entities;
        this.block = blocks.size();
        this.entity = entities.size();
    }

    /** Works until the clock passes {@code deadline} or enough blocks are handled. Returns true when nothing is left. */
    boolean step(long deadline, int maximumBlocks) {
        for (int handled = 0; handled < maximumBlocks; handled++) {
            if ((handled & 63) == 63 && deadline != Long.MAX_VALUE && System.nanoTime() - deadline >= 0) {
                return false;
            }
            if (entity > 0) {
                EntityChange change = entities.get(--entity);
                if (change.getKind() == EntityChange.Kind.DELETE == respawning) {
                    HistoryService.undoEntity(change);
                }
            } else if (block > 0) {
                blocks.get(--block).undo();
            } else if (!respawning) {
                respawning = true;
                entity = entities.size();
            } else {
                return true;
            }
        }
        return false;
    }

    void finish() {
        while (!step(Long.MAX_VALUE, Integer.MAX_VALUE)) {
            // Keep going.
        }
    }

    /** How many blocks still have to be put back. */
    int remaining() {
        return block;
    }
}
