package com.bayzyl.blender.client.render;

import com.bayzyl.blender.geometry.Box;
import com.bayzyl.blender.geometry.Placement;
import com.mojang.blaze3d.systems.RenderSystem;
import com.mojang.blaze3d.vertex.BufferBuilder;
import com.mojang.blaze3d.vertex.ByteBufferBuilder;
import com.mojang.blaze3d.vertex.DefaultVertexFormat;
import com.mojang.blaze3d.vertex.MeshData;
import com.mojang.blaze3d.vertex.VertexConsumer;
import com.mojang.renderpearl.api.buffers.GpuBuffer;
import com.mojang.renderpearl.api.pipeline.PrimitiveTopology;
import net.minecraft.client.Minecraft;
import net.minecraft.client.color.block.BlockColors;
import net.minecraft.client.renderer.BiomeColors;
import net.minecraft.client.renderer.block.BlockAndTintGetter;
import net.minecraft.client.renderer.block.BlockStateModelSet;
import net.minecraft.client.renderer.block.FluidRenderer;
import net.minecraft.client.renderer.block.FluidStateModelSet;
import net.minecraft.client.renderer.block.ModelBlockRenderer;
import net.minecraft.client.renderer.block.dispatch.BlockStateModel;
import net.minecraft.client.renderer.texture.OverlayTexture;
import net.minecraft.client.renderer.texture.TextureAtlasSprite;
import net.minecraft.core.BlockPos;
import net.minecraft.core.Direction;
import net.minecraft.util.ARGB;
import net.minecraft.util.LightCoordsUtil;
import net.minecraft.util.Util;
import net.minecraft.world.level.CardinalLighting;
import net.minecraft.world.level.ColorResolver;
import net.minecraft.world.level.EmptyBlockGetter;
import net.minecraft.world.level.LightLayer;
import net.minecraft.world.level.block.Blocks;
import net.minecraft.world.level.block.RenderShape;
import net.minecraft.world.level.block.entity.BlockEntity;
import net.minecraft.world.level.block.state.BlockState;
import net.minecraft.world.level.lighting.LevelLightEngine;
import net.minecraft.world.level.material.FluidState;
import net.minecraft.world.phys.AABB;

import java.util.concurrent.CompletableFuture;
import java.util.function.Supplier;

/**
 * The faces of a ghost, kept on the graphics card. Building it once and only shifting it afterwards is what lets a
 * large build follow the mouse smoothly.
 */
public final class GhostMesh implements AutoCloseable {
    /** Around fifty megabytes on the graphics card. */
    public static final int MAX_FACES = 400_000;
    private static final int STARTING_MEMORY = 1 << 20;

    private final Box size;
    private final GpuBuffer vertices;
    private final int indexCount;
    private final boolean cutShort;
    private final boolean complete;
    private final BlockPos corner;

    private GhostMesh(Built built, GpuBuffer vertices, int indexCount) {
        this.size = built.size;
        this.vertices = vertices;
        this.indexCount = indexCount;
        this.cutShort = built.cutShort;
        this.complete = built.complete;
        this.corner = built.corner;
    }

    /** The ghost's box, counted from zero, after turning. */
    public Box size() {
        return size;
    }

    /** True if the build has more faces than a ghost may show. */
    public boolean cutShort() {
        return cutShort;
    }

    /** False if part of the build was not loaded when it was picked up. */
    public boolean complete() {
        return complete;
    }

    public int faces() {
        return indexCount / 6;
    }

    /** Where a brush's shape starts, seen from the block it is aimed at. */
    BlockPos corner() {
        return corner;
    }

    GpuBuffer vertices() {
        return vertices;
    }

    int indexCount() {
        return indexCount;
    }

    @Override
    public void close() {
        if (vertices != null) {
            vertices.close();
        }
    }

    /**
     * Builds a ghost's faces on a worker thread. They still have to be uploaded on the render thread.
     *
     * @param orientation a placement of the blocks' own box, of which only the turning and mirroring matter. Null leaves
     *                    the blocks as they are
     * @param tintAt      where to read grass and water colours from
     */
    public static CompletableFuture<Built> build(Supplier<GhostBlocks> blocks, Placement orientation, BlockPos tintAt) {
        Minecraft minecraft = Minecraft.getInstance();
        BlockStateModelSet models = minecraft.getModelManager().getBlockStateModelSet();
        FluidStateModelSet fluids = minecraft.getModelManager().getFluidStateModelSet();
        BlockColors colors = minecraft.getBlockColors();
        Tints tints = Tints.at(tintAt);
        return CompletableFuture.supplyAsync(() -> tessellate(blocks.get(), orientation, models, fluids, colors, tints),
                Util.backgroundExecutor());
    }

    /** Faces waiting to be uploaded. Their memory is not Java's, so whoever has one must upload or close it. */
    public static final class Built implements AutoCloseable {
        private final Box size;
        private final ByteBufferBuilder memory;
        private final MeshData data;
        private final boolean cutShort;
        private final boolean complete;
        private final BlockPos corner;

        private Built(Box size, ByteBufferBuilder memory, MeshData data, boolean cutShort, boolean complete, BlockPos corner) {
            this.size = size;
            this.memory = memory;
            this.data = data;
            this.cutShort = cutShort;
            this.complete = complete;
            this.corner = corner;
        }

        /** Hands the faces to the graphics card. Only on the render thread. */
        public GhostMesh upload() {
            try {
                if (data == null) {
                    return new GhostMesh(this, null, 0);
                }
                return new GhostMesh(this, RenderSystem.getDevice().createBuffer(() -> "BzlBlender ghost",
                        GpuBuffer.USAGE_VERTEX, data.vertexBuffer()), data.drawState().indexCount());
            } finally {
                close();
            }
        }

        @Override
        public void close() {
            if (data != null) {
                data.close();
            }
            memory.close();
        }
    }

    private static Built tessellate(GhostBlocks source, Placement orientation, BlockStateModelSet models,
                                    FluidStateModelSet fluids, BlockColors colors, Tints tints) {
        Placement turned = orientation == null ? Placement.shift(source.size(), 0, 0, 0)
                : new Placement(source.size(), 0, 0, 0, orientation.quarterTurns(), orientation.flipX(),
                        orientation.flipY(), orientation.flipZ());
        GhostLevel level = new GhostLevel(source.oriented(turned), turned, tints);
        Box size = turned.destination();
        ByteBufferBuilder memory = new ByteBufferBuilder(STARTING_MEMORY);
        try {
            Faces faces = new Faces(new BufferBuilder(memory, PrimitiveTopology.QUADS, DefaultVertexFormat.BLOCK));
            ModelBlockRenderer blockRenderer = new ModelBlockRenderer(false, true, colors);
            FluidRenderer fluidRenderer = new FluidRenderer(fluids);
            BlockPos.MutableBlockPos at = new BlockPos.MutableBlockPos();
            for (int y = 0; y < size.sizeY() && !faces.full(); y++) {
                for (int z = 0; z < size.sizeZ() && !faces.full(); z++) {
                    for (int x = 0; x < size.sizeX(); x++) {
                        BlockState state = level.getBlockState(at.set(x, y, z));
                        if (!state.isAir()) {
                            addBlock(faces, level, at, state, models, blockRenderer, fluidRenderer);
                        }
                    }
                }
            }
            return new Built(size, memory, faces.builder.build(), faces.full(), source.complete(), source.corner());
        } catch (Throwable failure) {
            memory.close();
            throw failure;
        }
    }

    private static void addBlock(Faces faces, GhostLevel level, BlockPos at, BlockState state, BlockStateModelSet models,
                                 ModelBlockRenderer blockRenderer, FluidRenderer fluidRenderer) {
        int before = faces.count;
        FluidState fluid = state.getFluidState();
        if (!fluid.isEmpty()) {
            faces.shiftForFluid(at);
            fluidRenderer.tesselate(level, at, layer -> faces, state, fluid);
        }
        BlockStateModel model = models.get(state);
        int beforeModel = faces.count;
        if (state.getRenderShape() == RenderShape.MODEL) {
            blockRenderer.tesselateBlock((x, y, z, quad, instance) -> {
                faces.builder.putBlockBakedQuad(x, y, z, quad, instance);
                faces.count++;
            }, at.getX(), at.getY(), at.getZ(), level, at, state, model, state.getSeed(at));
        }
        boolean drawnByGame = faces.count > beforeModel || fluid.isSource() && faces.count > before;
        if (!drawnByGame && !level.surrounded(at)) {
            // Chests, signs and the like are drawn by special code in the world. A box in their material stands in.
            for (AABB box : state.getShape(EmptyBlockGetter.INSTANCE, BlockPos.ZERO).toAabbs()) {
                faces.addBox(box.move(at), model.particleMaterial().sprite());
            }
        }
    }

    /** Collects faces, counting them, and moves fluid faces from the chunk position the game gives them to ours. */
    private static final class Faces implements VertexConsumer {
        private final BufferBuilder builder;
        private int count;
        private int fluidCorners;
        private float shiftX;
        private float shiftY;
        private float shiftZ;

        Faces(BufferBuilder builder) {
            this.builder = builder;
        }

        boolean full() {
            return count >= MAX_FACES;
        }

        void shiftForFluid(BlockPos at) {
            shiftX = at.getX() - (at.getX() & 15);
            shiftY = at.getY() - (at.getY() & 15);
            shiftZ = at.getZ() - (at.getZ() & 15);
        }

        void addBox(AABB box, TextureAtlasSprite sprite) {
            for (Direction side : Direction.values()) {
                int shade = ARGB.gray(CardinalLighting.DEFAULT.byFace(side));
                for (int corner = 0; corner < 4; corner++) {
                    float[] at = corner(box, side, corner);
                    float u = side.getAxis() == Direction.Axis.X ? at[2] : at[0];
                    float v = side.getAxis() == Direction.Axis.Y ? at[2] : 1 - fraction(at[1], box.minY);
                    builder.addVertex(at[0], at[1], at[2], shade, sprite.getU(fraction(u, side.getAxis() == Direction.Axis.X
                                    ? box.minZ : box.minX)), sprite.getV(side.getAxis() == Direction.Axis.Y ? fraction(v, box.minZ) : v),
                            OverlayTexture.NO_OVERLAY, LightCoordsUtil.FULL_BRIGHT, side.getStepX(), side.getStepY(), side.getStepZ());
                }
                count++;
            }
        }

        private static float fraction(float value, double start) {
            return Math.clamp((float) (value - Math.floor(start)), 0, 1);
        }

        /** The corners of one side, counter-clockwise from outside. */
        private static float[] corner(AABB box, Direction side, int corner) {
            boolean first = corner == 1 || corner == 2;
            boolean second = corner >= 2;
            if (side.getAxisDirection() == Direction.AxisDirection.NEGATIVE == (side.getAxis() != Direction.Axis.Z)) {
                first = !first;
            }
            double x0 = box.minX;
            double x1 = box.maxX;
            double y0 = box.minY;
            double y1 = box.maxY;
            double z0 = box.minZ;
            double z1 = box.maxZ;
            return switch (side) {
                case WEST, EAST -> new float[]{(float) (side == Direction.EAST ? x1 : x0), (float) (second ? y1 : y0),
                        (float) (first ? z0 : z1)};
                case DOWN, UP -> new float[]{(float) (first ? x1 : x0), (float) (side == Direction.UP ? y1 : y0),
                        (float) (second ? z0 : z1)};
                case NORTH, SOUTH -> new float[]{(float) (first ? x1 : x0), (float) (second ? y1 : y0),
                        (float) (side == Direction.SOUTH ? z1 : z0)};
            };
        }

        private void fluidCorner() {
            if (++fluidCorners == 4) {
                fluidCorners = 0;
                count++;
            }
        }

        @Override
        public void addVertex(float x, float y, float z, int color, float u, float v, int overlay, int light, float normalX,
                              float normalY, float normalZ) {
            builder.addVertex(x + shiftX, y + shiftY, z + shiftZ, color, u, v, overlay, light, normalX, normalY, normalZ);
            fluidCorner();
        }

        @Override
        public VertexConsumer addVertex(float x, float y, float z) {
            builder.addVertex(x + shiftX, y + shiftY, z + shiftZ);
            fluidCorner();
            return this;
        }

        @Override
        public VertexConsumer setColor(int red, int green, int blue, int alpha) {
            builder.setColor(red, green, blue, alpha);
            return this;
        }

        @Override
        public VertexConsumer setColor(int color) {
            builder.setColor(color);
            return this;
        }

        @Override
        public VertexConsumer setUv(float u, float v) {
            builder.setUv(u, v);
            return this;
        }

        @Override
        public VertexConsumer setUv1(int u, int v) {
            builder.setUv1(u, v);
            return this;
        }

        @Override
        public VertexConsumer setUv2(int u, int v) {
            builder.setUv2(u, v);
            return this;
        }

        @Override
        public VertexConsumer setUv3(float u, float v) {
            builder.setUv3(u, v);
            return this;
        }

        @Override
        public VertexConsumer setNormal(float x, float y, float z) {
            builder.setNormal(x, y, z);
            return this;
        }

        @Override
        public VertexConsumer setLineWidth(float width) {
            builder.setLineWidth(width);
            return this;
        }
    }

    /** Grass, leaf and water colours at one spot. A whole ghost uses the colours of the place it is shown. */
    private record Tints(int grass, int foliage, int dryFoliage, int water) {
        static Tints at(BlockPos pos) {
            var level = Minecraft.getInstance().level;
            return new Tints(level.getBlockTint(pos, BiomeColors.GRASS_COLOR_RESOLVER),
                    level.getBlockTint(pos, BiomeColors.FOLIAGE_COLOR_RESOLVER),
                    level.getBlockTint(pos, BiomeColors.DRY_FOLIAGE_COLOR_RESOLVER),
                    level.getBlockTint(pos, BiomeColors.WATER_COLOR_RESOLVER));
        }

        int of(ColorResolver resolver) {
            if (resolver == BiomeColors.WATER_COLOR_RESOLVER) {
                return water;
            }
            if (resolver == BiomeColors.FOLIAGE_COLOR_RESOLVER) {
                return foliage;
            }
            return resolver == BiomeColors.DRY_FOLIAGE_COLOR_RESOLVER ? dryFoliage : grass;
        }
    }

    /** Presents the turned blocks to the game's own block renderer as a small, evenly lit world. */
    private static final class GhostLevel implements BlockAndTintGetter {
        private static final BlockState AIR = Blocks.AIR.defaultBlockState();

        private final GhostBlocks blocks;
        private final Placement turned;
        private final Box size;
        private final Tints tints;

        GhostLevel(GhostBlocks blocks, Placement turned, Tints tints) {
            this.blocks = blocks;
            this.turned = turned;
            this.size = turned.destination();
            this.tints = tints;
        }

        boolean surrounded(BlockPos at) {
            for (Direction side : Direction.values()) {
                if (!getBlockState(at.relative(side)).isSolidRender()) {
                    return false;
                }
            }
            return true;
        }

        @Override
        public BlockState getBlockState(BlockPos at) {
            int x = at.getX();
            int y = at.getY();
            int z = at.getZ();
            return size.contains(x, y, z) ? blocks.at(turned.sourceX(x, z), turned.sourceY(y), turned.sourceZ(x, z)) : AIR;
        }

        @Override
        public FluidState getFluidState(BlockPos at) {
            return getBlockState(at).getFluidState();
        }

        @Override
        public BlockEntity getBlockEntity(BlockPos at) {
            return null;
        }

        @Override
        public CardinalLighting cardinalLighting() {
            return CardinalLighting.DEFAULT;
        }

        @Override
        public int getBlockTint(BlockPos at, ColorResolver resolver) {
            return tints.of(resolver);
        }

        @Override
        public LevelLightEngine getLightEngine() {
            return LevelLightEngine.EMPTY;
        }

        @Override
        public int getBrightness(LightLayer layer, BlockPos at) {
            return 15;
        }

        @Override
        public int getRawBrightness(BlockPos at, int darkening) {
            return 15;
        }

        @Override
        public int getHeight() {
            return size.sizeY();
        }

        @Override
        public int getMinY() {
            return 0;
        }
    }
}
