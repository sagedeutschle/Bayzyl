package com.bayzyl.blender.client.render;

import com.bayzyl.blender.geometry.Box;
import com.bayzyl.blender.geometry.Placement;
import com.bayzyl.blender.geometry.StateTransform;
import com.bayzyl.blender.protocol.BlockVolume;
import com.bayzyl.shape.ShapeOffsets;
import com.mojang.brigadier.exceptions.CommandSyntaxException;
import it.unimi.dsi.fastutil.objects.Reference2IntOpenHashMap;
import net.minecraft.client.multiplayer.ClientLevel;
import net.minecraft.commands.arguments.blocks.BlockStateParser;
import net.minecraft.core.BlockPos;
import net.minecraft.core.registries.BuiltInRegistries;
import net.minecraft.world.level.block.Block;
import net.minecraft.world.level.block.Blocks;
import net.minecraft.world.level.block.state.BlockState;
import net.minecraft.world.level.chunk.LevelChunk;
import net.minecraft.world.level.chunk.LevelChunkSection;
import net.minecraft.world.level.chunk.PalettedContainer;
import net.minecraft.world.level.chunk.status.ChunkStatus;

import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.function.Supplier;

/** A copy of some blocks taken at one moment. It never changes, so a ghost can be built from it on any thread. */
public final class GhostBlocks {
    /** Two bytes a block. Larger builds are shown as an outline. */
    public static final long MAX_CELLS = 4_000_000;

    /** Stands for blocks the game has not loaded. The game itself uses this kind of air outside the world. */
    private static final BlockState UNSEEN = Blocks.VOID_AIR.defaultBlockState();

    private final Box size;
    private final char[] cells;
    private final List<BlockState> palette;
    private final boolean complete;
    private final BlockPos corner;

    private GhostBlocks(Box size, char[] cells, List<BlockState> palette, boolean complete, BlockPos corner) {
        this.size = size;
        this.cells = cells;
        this.palette = List.copyOf(palette);
        this.complete = complete;
        this.corner = corner;
    }

    /** The blocks' own box, counted from zero. */
    public Box size() {
        return size;
    }

    /** False if part of the build was too far away for the game to have loaded it. */
    public boolean complete() {
        return complete;
    }

    /** Where a brush's shape starts, seen from the block it is aimed at. Zero for anything else. */
    public BlockPos corner() {
        return corner;
    }

    public BlockState at(int x, int y, int z) {
        return palette.get(cells[index(size, x, y, z)]);
    }

    /** Whether both show the same build. What was too far away to be seen cannot count as a difference. */
    public boolean sameAs(GhostBlocks other) {
        if (!size.equals(other.size)) {
            return false;
        }
        boolean[][] same = new boolean[palette.size()][other.palette.size()];
        for (int mine = 0; mine < palette.size(); mine++) {
            for (int theirs = 0; theirs < other.palette.size(); theirs++) {
                BlockState state = palette.get(mine);
                BlockState otherState = other.palette.get(theirs);
                same[mine][theirs] = state == otherState || state == UNSEEN || otherState == UNSEEN;
            }
        }
        for (int cell = 0; cell < cells.length; cell++) {
            if (!same[cells[cell]][other.cells[cell]]) {
                return false;
            }
        }
        return true;
    }

    /** How many of each block there are, leaving out air. */
    public Map<Block, Integer> count() {
        int[] perState = new int[palette.size()];
        for (char cell : cells) {
            perState[cell]++;
        }
        Map<Block, Integer> counts = new HashMap<>();
        for (int id = 0; id < perState.length; id++) {
            if (perState[id] > 0 && !palette.get(id).isAir()) {
                counts.merge(palette.get(id).getBlock(), perState[id], Integer::sum);
            }
        }
        return counts;
    }

    private static int index(Box size, int x, int y, int z) {
        return (y * size.sizeZ() + z) * size.sizeX() + x;
    }

    /** The same blocks with every state turned and mirrored the way the server will place it. */
    public GhostBlocks oriented(Placement placement) {
        return new GhostBlocks(size, cells, palette.stream().map(state -> orient(state, placement)).toList(), complete, corner);
    }

    private static BlockState orient(BlockState state, Placement placement) {
        String text = BlockStateParser.serialize(state);
        String turned = StateTransform.apply(text, placement.quarterTurns(), placement.flipX(), placement.flipY(),
                placement.flipZ(), candidate -> parse(candidate) != null);
        BlockState result = turned.equals(text) ? null : parse(turned);
        return result == null ? state : result;
    }

    /** Reads a block state the way the game writes it, or returns null if there is no such state. */
    public static BlockState parse(String text) {
        try {
            return BlockStateParser.parseForBlock(BuiltInRegistries.BLOCK, text, false).blockState();
        } catch (CommandSyntaxException noSuchState) {
            return null;
        }
    }

    /**
     * Copies blocks from the world. The sections are copied now, on the main thread, which is quick. Sorting them out
     * happens when the result is asked for, which may be on another thread.
     */
    public static Supplier<GhostBlocks> capture(ClientLevel level, Box box) {
        record Part(int minX, int minY, int minZ, PalettedContainer<BlockState> states) {
        }
        List<Part> parts = new ArrayList<>();
        List<Box> unseen = new ArrayList<>();
        for (int chunkX = box.minX() >> 4; chunkX <= box.maxX() >> 4; chunkX++) {
            for (int chunkZ = box.minZ() >> 4; chunkZ <= box.maxZ() >> 4; chunkZ++) {
                if (!(level.getChunkSource().getChunk(chunkX, chunkZ, ChunkStatus.FULL, false) instanceof LevelChunk chunk)) {
                    unseen.add(new Box(Math.max(box.minX(), chunkX << 4), box.minY(), Math.max(box.minZ(), chunkZ << 4),
                            Math.min(box.maxX(), (chunkX << 4) + 15), box.maxY(), Math.min(box.maxZ(), (chunkZ << 4) + 15)));
                    continue;
                }
                LevelChunkSection[] sections = chunk.getSections();
                for (int sectionY = box.minY() >> 4; sectionY <= box.maxY() >> 4; sectionY++) {
                    int index = level.getSectionIndexFromSectionY(sectionY);
                    if (index >= 0 && index < sections.length && !sections[index].hasOnlyAir()) {
                        parts.add(new Part(chunkX << 4, sectionY << 4, chunkZ << 4, sections[index].getStates().copy()));
                    }
                }
            }
        }
        return () -> {
            Box size = new Box(0, 0, 0, box.sizeX() - 1, box.sizeY() - 1, box.sizeZ() - 1);
            Filler filler = new Filler(size);
            for (Part part : parts) {
                for (int y = Math.max(box.minY(), part.minY()); y <= Math.min(box.maxY(), part.minY() + 15); y++) {
                    for (int z = Math.max(box.minZ(), part.minZ()); z <= Math.min(box.maxZ(), part.minZ() + 15); z++) {
                        for (int x = Math.max(box.minX(), part.minX()); x <= Math.min(box.maxX(), part.minX() + 15); x++) {
                            filler.set(x - box.minX(), y - box.minY(), z - box.minZ(),
                                    part.states().get(x & 15, y & 15, z & 15));
                        }
                    }
                }
            }
            for (Box part : unseen) {
                for (int y = part.minY(); y <= part.maxY(); y++) {
                    for (int z = part.minZ(); z <= part.maxZ(); z++) {
                        for (int x = part.minX(); x <= part.maxX(); x++) {
                            filler.set(x - box.minX(), y - box.minY(), z - box.minZ(), UNSEEN);
                        }
                    }
                }
            }
            return filler.finish(unseen.isEmpty(), BlockPos.ZERO);
        };
    }

    /** Blocks the server sent, such as the clipboard. States this game does not know are shown as air. */
    public static GhostBlocks of(BlockVolume volume) {
        Box size = new Box(0, 0, 0, volume.sizeX() - 1, volume.sizeY() - 1, volume.sizeZ() - 1);
        List<BlockState> palette = new ArrayList<>();
        for (String text : volume.palette()) {
            BlockState state = parse(text);
            palette.add(state == null ? Blocks.AIR.defaultBlockState() : state);
        }
        int[] from = volume.cells();
        char[] cells = new char[from.length];
        for (int i = 0; i < from.length; i++) {
            cells[i] = (char) from[i];
        }
        return new GhostBlocks(size, cells, palette, true, BlockPos.ZERO);
    }

    /** A brush's shape filled with one block. */
    public static GhostBlocks shape(long[] offsets, BlockState block) {
        int minX = 0;
        int minY = 0;
        int minZ = 0;
        int maxX = 0;
        int maxY = 0;
        int maxZ = 0;
        for (long offset : offsets) {
            minX = Math.min(minX, ShapeOffsets.x(offset));
            minY = Math.min(minY, ShapeOffsets.y(offset));
            minZ = Math.min(minZ, ShapeOffsets.z(offset));
            maxX = Math.max(maxX, ShapeOffsets.x(offset));
            maxY = Math.max(maxY, ShapeOffsets.y(offset));
            maxZ = Math.max(maxZ, ShapeOffsets.z(offset));
        }
        Filler filler = new Filler(new Box(0, 0, 0, maxX - minX, maxY - minY, maxZ - minZ));
        for (long offset : offsets) {
            filler.set(ShapeOffsets.x(offset) - minX, ShapeOffsets.y(offset) - minY, ShapeOffsets.z(offset) - minZ, block);
        }
        return filler.finish(true, new BlockPos(minX, minY, minZ));
    }

    private static final class Filler {
        private final Box size;
        private final char[] cells;
        private final List<BlockState> palette = new ArrayList<>();
        private final Reference2IntOpenHashMap<BlockState> ids = new Reference2IntOpenHashMap<>();

        Filler(Box size) {
            this.size = size;
            this.cells = new char[Math.toIntExact(size.volume())];
            palette.add(Blocks.AIR.defaultBlockState());
            ids.put(Blocks.AIR.defaultBlockState(), 0);
            ids.defaultReturnValue(-1);
        }

        void set(int x, int y, int z, BlockState state) {
            int id = ids.getInt(state);
            if (id < 0) {
                id = palette.size();
                palette.add(state);
                ids.put(state, id);
            }
            cells[index(size, x, y, z)] = (char) id;
        }

        GhostBlocks finish(boolean complete, BlockPos corner) {
            return new GhostBlocks(size, cells, palette, complete, corner);
        }
    }
}
