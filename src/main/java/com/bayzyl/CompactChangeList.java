package com.bayzyl;

import org.bukkit.Location;
import org.bukkit.World;
import org.bukkit.block.BlockState;
import org.bukkit.block.data.BlockData;

import java.lang.ref.WeakReference;
import java.util.AbstractList;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.RandomAccess;

/**
 * An undo record that costs twelve bytes a block instead of a few hundred. Positions are packed and block states are
 * stored once, so moving a million blocks leaves room to undo it. {@link BlockChange} objects are made on request.
 */
final class CompactChangeList extends AbstractList<BlockChange> implements RandomAccess {
    private static final int SEGMENT_BITS = 16;
    private static final int SEGMENT = 1 << SEGMENT_BITS;

    // Like Location, this must not keep an unloaded world in memory.
    private final WeakReference<World> world;
    private final List<long[]> positions;
    private final List<char[]> befores;
    private final List<char[]> afters;
    private final BlockData[] states;
    private final Map<Integer, BlockState[]> contents;
    private final int size;

    private CompactChangeList(Builder builder) {
        this.world = new WeakReference<>(builder.world);
        this.positions = List.copyOf(builder.positions);
        this.befores = List.copyOf(builder.befores);
        this.afters = List.copyOf(builder.afters);
        this.states = builder.states.toArray(BlockData[]::new);
        this.contents = Map.copyOf(builder.contents);
        this.size = builder.size;
    }

    @Override
    public BlockChange get(int index) {
        java.util.Objects.checkIndex(index, size);
        int segment = index >> SEGMENT_BITS;
        int slot = index & SEGMENT - 1;
        WorldPosCodec.Position at = WorldPosCodec.unpack(positions.get(segment)[slot]);
        BlockChange change = new BlockChange(new Location(world.get(), at.x(), at.y(), at.z()),
                states[befores.get(segment)[slot]], states[afters.get(segment)[slot]]);
        BlockState[] inside = contents.get(index);
        return inside == null ? change : change.withContents(inside[0], inside[1]);
    }

    @Override
    public int size() {
        return size;
    }

    boolean holdsContents() {
        return !contents.isEmpty();
    }

    static final class Builder {
        private final World world;
        private final List<long[]> positions = new ArrayList<>();
        private final List<char[]> befores = new ArrayList<>();
        private final List<char[]> afters = new ArrayList<>();
        private final List<BlockData> states = new ArrayList<>();
        private final Map<BlockData, Character> ids = new HashMap<>();
        private final Map<Integer, BlockState[]> contents = new HashMap<>();
        private int size;

        Builder(World world) {
            this.world = world;
        }

        void add(int x, int y, int z, BlockData before, BlockData after, BlockState beforeContents, BlockState afterContents) {
            int slot = size & SEGMENT - 1;
            if (slot == 0) {
                positions.add(new long[SEGMENT]);
                befores.add(new char[SEGMENT]);
                afters.add(new char[SEGMENT]);
            }
            positions.getLast()[slot] = WorldPosCodec.pack(x, y, z);
            befores.getLast()[slot] = id(before);
            afters.getLast()[slot] = id(after);
            if (beforeContents != null || afterContents != null) {
                contents.put(size, new BlockState[]{beforeContents, afterContents});
            }
            size++;
        }

        int size() {
            return size;
        }

        /** The changes so far. Adding more afterwards does not affect the returned list. */
        List<BlockChange> build() {
            return new CompactChangeList(this);
        }

        private char id(BlockData state) {
            Character known = ids.get(state);
            if (known != null) {
                return known;
            }
            if (states.size() > Character.MAX_VALUE) {
                throw new IllegalStateException("An edit cannot involve more than 65,536 different block states.");
            }
            char id = (char) states.size();
            states.add(state);
            ids.put(state, id);
            return id;
        }
    }
}
