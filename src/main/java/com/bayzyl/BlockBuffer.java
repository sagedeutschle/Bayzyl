package com.bayzyl;

import org.bukkit.Material;
import org.bukkit.block.BlockState;
import org.bukkit.block.data.BlockData;

import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.function.UnaryOperator;

/** A box of blocks held in memory at two bytes each, plus whatever its chests, signs and the like contain. */
final class BlockBuffer {
    /** Marks a cell that says nothing about the block it lands on. */
    static final int SKIP = 0;

    private final char[] cells;
    private final List<BlockData> states = new ArrayList<>();
    private final Map<BlockData, Integer> ids = new HashMap<>();
    private final Map<Integer, BlockState> contents = new HashMap<>();
    private BlockData[] placed;
    private boolean[] air;

    BlockBuffer(int size) {
        cells = new char[size];
        states.add(null);
    }

    void set(int index, BlockData state, BlockState inside) {
        if (state == null) {
            cells[index] = SKIP;
            return;
        }
        Integer id = ids.get(state);
        if (id == null) {
            id = states.size();
            if (id > Character.MAX_VALUE) {
                throw new IllegalStateException("A build cannot contain more than 65,535 different block states.");
            }
            states.add(state);
            ids.put(state, id);
        }
        cells[index] = (char) (int) id;
        if (inside != null) {
            contents.put(index, inside);
        }
    }

    /** Works out how each state looks once placed. There are few states however large the build is. */
    void prepare(UnaryOperator<BlockData> transform) {
        placed = new BlockData[states.size()];
        air = new boolean[states.size()];
        for (int id = 1; id < placed.length; id++) {
            placed[id] = transform.apply(states.get(id));
            air[id] = states.get(id).getMaterial().isAir();
        }
    }

    int id(int index) {
        return cells[index];
    }

    boolean isAir(int id) {
        return air[id];
    }

    BlockData placed(int id) {
        return placed[id];
    }

    Material material(int id) {
        return states.get(id).getMaterial();
    }

    BlockState contents(int index) {
        return contents.get(index);
    }
}
