package com.bayzyl;

import com.bayzyl.blender.geometry.Box;

/**
 * Visits every block of a box one chunk column at a time, starting from a chosen side on each axis.
 *
 * <p>The starting side matters when a build moves onto part of itself. Starting from the side it moves towards means
 * each block has already been copied onward by the time something is written over it.
 */
final class BoxCursor {
    private final Box box;
    private final int stepX;
    private final int stepY;
    private final int stepZ;
    private int chunkX;
    private int chunkZ;
    private int x;
    private int y;
    private int z;
    private boolean started;

    BoxCursor(Box box, boolean fromHighX, boolean fromHighY, boolean fromHighZ) {
        this.box = box;
        this.stepX = fromHighX ? -1 : 1;
        this.stepY = fromHighY ? -1 : 1;
        this.stepZ = fromHighZ ? -1 : 1;
    }

    /** Moves to the next block, or returns false after the last one. */
    boolean next() {
        if (!started) {
            started = true;
            chunkX = (stepX > 0 ? box.minX() : box.maxX()) >> 4;
            chunkZ = (stepZ > 0 ? box.minZ() : box.maxZ()) >> 4;
            enterColumn();
            return true;
        }
        x += stepX;
        if (x >= lowX() && x <= highX()) {
            return true;
        }
        x = stepX > 0 ? lowX() : highX();
        z += stepZ;
        if (z >= lowZ() && z <= highZ()) {
            return true;
        }
        z = stepZ > 0 ? lowZ() : highZ();
        y += stepY;
        if (y >= box.minY() && y <= box.maxY()) {
            return true;
        }
        chunkZ += stepZ;
        if (chunkZ < box.minZ() >> 4 || chunkZ > box.maxZ() >> 4) {
            chunkZ = (stepZ > 0 ? box.minZ() : box.maxZ()) >> 4;
            chunkX += stepX;
            if (chunkX < box.minX() >> 4 || chunkX > box.maxX() >> 4) {
                return false;
            }
        }
        enterColumn();
        return true;
    }

    int x() {
        return x;
    }

    int y() {
        return y;
    }

    int z() {
        return z;
    }

    private void enterColumn() {
        x = stepX > 0 ? lowX() : highX();
        y = stepY > 0 ? box.minY() : box.maxY();
        z = stepZ > 0 ? lowZ() : highZ();
    }

    private int lowX() {
        return Math.max(box.minX(), chunkX << 4);
    }

    private int highX() {
        return Math.min(box.maxX(), (chunkX << 4) + 15);
    }

    private int lowZ() {
        return Math.max(box.minZ(), chunkZ << 4);
    }

    private int highZ() {
        return Math.min(box.maxZ(), (chunkZ << 4) + 15);
    }
}
