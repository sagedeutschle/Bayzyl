package com.bayzyl.blender.protocol;

import java.util.Arrays;
import java.util.List;
import java.util.Objects;

/**
 * A box of blocks: each cell points into a list of block states written the way the game writes them, such as
 * {@code minecraft:oak_stairs[facing=north]}. Cells run along x, then z, then y, like Bayzyl's clipboard.
 */
public record BlockVolume(int sizeX, int sizeY, int sizeZ, List<String> palette, int[] cells) {
    public BlockVolume {
        palette = List.copyOf(palette);
        Objects.requireNonNull(cells, "cells");
        if (sizeX <= 0 || sizeY <= 0 || sizeZ <= 0 || (long) sizeX * sizeY * sizeZ != cells.length) {
            throw new IllegalArgumentException("A " + sizeX + "x" + sizeY + "x" + sizeZ + " volume cannot have "
                    + cells.length + " cells.");
        }
        for (int cell : cells) {
            if (cell < 0 || cell >= palette.size()) {
                throw new IllegalArgumentException("Cell points at state " + cell + " of " + palette.size() + ".");
            }
        }
    }

    public String at(int x, int y, int z) {
        return palette.get(cells[(y * sizeZ + z) * sizeX + x]);
    }

    @Override
    public boolean equals(Object other) {
        return other instanceof BlockVolume that && sizeX == that.sizeX && sizeY == that.sizeY && sizeZ == that.sizeZ
                && palette.equals(that.palette) && Arrays.equals(cells, that.cells);
    }

    @Override
    public int hashCode() {
        return Objects.hash(sizeX, sizeY, sizeZ, palette, Arrays.hashCode(cells));
    }

    @Override
    public String toString() {
        return "BlockVolume[" + sizeX + "x" + sizeY + "x" + sizeZ + ", " + palette.size() + " states]";
    }
}
