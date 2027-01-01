package com.bayzyl.blender.client.render;

import com.mojang.blaze3d.pipeline.RenderTarget;
import com.mojang.blaze3d.systems.RenderSystem;
import com.mojang.renderpearl.api.buffers.GpuBufferSlice;
import com.mojang.renderpearl.api.commands.RenderPass;
import com.mojang.renderpearl.api.pipeline.BlendFunction;
import com.mojang.renderpearl.api.pipeline.ColorTargetState;
import com.mojang.renderpearl.api.pipeline.CompareOp;
import com.mojang.renderpearl.api.pipeline.DepthStencilState;
import com.mojang.renderpearl.api.pipeline.PrimitiveTopology;
import com.mojang.renderpearl.api.pipeline.RenderPipeline;
import com.mojang.renderpearl.api.textures.FilterMode;
import net.minecraft.client.Minecraft;
import net.minecraft.client.renderer.RenderPipelines;
import net.minecraft.client.renderer.texture.AbstractTexture;
import net.minecraft.client.renderer.texture.TextureAtlas;
import net.minecraft.resources.Identifier;
import net.minecraft.world.phys.Vec3;
import org.joml.Matrix4f;
import org.joml.Vector4f;

import java.util.ArrayList;
import java.util.List;
import java.util.Optional;
import java.util.OptionalDouble;

/**
 * Draws ghosts in a pass of their own, right after the world.
 *
 * <p>Each ghost is drawn three times: faintly where the world hides it, then into the depth buffer only, then in
 * colour where the depth matches. The last two together show just the outer surface, like a hologram, instead of
 * every face behind it shining through.
 */
public final class GhostRenderer {
    /** The world draws nearer things with greater depth values, so "behind" means a smaller one. */
    private static final RenderPipeline HIDDEN = RenderPipelines.register(RenderPipeline.builder(RenderPipelines.BLOCK_SNIPPET)
            .withLocation(id("ghost_hidden"))
            .withShaderDefine("ALPHA_CUTOUT", 0.02F)
            .withColorTargetState(new ColorTargetState(BlendFunction.TRANSLUCENT))
            .withDepthStencilState(new DepthStencilState(CompareOp.LESS_THAN, false))
            .build());
    private static final RenderPipeline DEPTH = RenderPipelines.register(RenderPipeline.builder(RenderPipelines.BLOCK_SNIPPET)
            .withLocation(id("ghost_depth"))
            .withShaderDefine("ALPHA_CUTOUT", 0.1F)
            .withColorTargetState(new ColorTargetState(Optional.empty(), ColorTargetState.DEFAULT.format(), ColorTargetState.WRITE_NONE))
            .withDepthStencilState(DepthStencilState.DEFAULT)
            .build());
    private static final RenderPipeline SURFACE = RenderPipelines.register(RenderPipeline.builder(RenderPipelines.BLOCK_SNIPPET)
            .withLocation(id("ghost_surface"))
            .withShaderDefine("ALPHA_CUTOUT", 0.02F)
            .withColorTargetState(new ColorTargetState(BlendFunction.TRANSLUCENT))
            .withDepthStencilState(new DepthStencilState(CompareOp.GREATER_THAN_OR_EQUAL, false))
            .build());

    /** A light sage wash, a little see-through. */
    public static final Vector4f HOLDING = new Vector4f(0.80f, 1.0f, 0.88f, 0.72f);
    public static final Vector4f BRUSH = new Vector4f(0.85f, 1.0f, 0.90f, 0.45f);
    /** Fainter, because a mask lets only some of the blocks through. */
    public static final Vector4f MASKED_BRUSH = new Vector4f(0.85f, 1.0f, 0.90f, 0.22f);
    private static final Vector4f SOLID = new Vector4f(1, 1, 1, 1);

    private record Ghost(GhostMesh mesh, int x, int y, int z, Vector4f tint) {
    }

    private final List<Ghost> queued = new ArrayList<>();

    /** Makes the pipelines exist before the game loads its shaders. */
    public static void prepare() {
    }

    private static Identifier id(String name) {
        return Identifier.fromNamespaceAndPath("bzlblender", "pipeline/" + name);
    }

    /** Shows a ghost with its lowest corner at a block, for this frame only. */
    public void show(GhostMesh mesh, int x, int y, int z, Vector4f tint) {
        if (mesh.indexCount() > 0) {
            queued.add(new Ghost(mesh, x, y, z, tint));
        }
    }

    public void draw(Vec3 camera) {
        if (queued.isEmpty()) {
            return;
        }
        Minecraft minecraft = Minecraft.getInstance();
        RenderTarget target = minecraft.gameRenderer.mainRenderTarget();
        AbstractTexture atlas = minecraft.getTextureManager().getTexture(TextureAtlas.LOCATION_BLOCKS);
        // Everything a pass needs must be on the graphics card before the pass opens.
        record Ready(GhostMesh mesh, GpuBufferSlice hidden, GpuBufferSlice depth, GpuBufferSlice surface) {
        }
        List<Ready> ready = new ArrayList<>();
        int mostIndices = 0;
        for (Ghost ghost : queued) {
            Matrix4f view = RenderSystem.getModelViewMatrixCopy().translate((float) (ghost.x() - camera.x),
                    (float) (ghost.y() - camera.y), (float) (ghost.z() - camera.z));
            Vector4f faint = new Vector4f(ghost.tint()).mul(1, 1, 1, 0.16f);
            ready.add(new Ready(ghost.mesh(), RenderSystem.getDynamicUniforms().writeTransform(view, faint),
                    RenderSystem.getDynamicUniforms().writeTransform(view, SOLID),
                    RenderSystem.getDynamicUniforms().writeTransform(view, ghost.tint())));
            mostIndices = Math.max(mostIndices, ghost.mesh().indexCount());
        }
        queued.clear();
        RenderSystem.AutoStorageIndexBuffer indices = RenderSystem.getSequentialBuffer(PrimitiveTopology.QUADS);
        var indexBuffer = indices.getBuffer(mostIndices);
        try (RenderPass pass = RenderSystem.getDevice().createCommandEncoder().createRenderPass(() -> "BzlBlender ghost",
                target.getColorTextureView(), Optional.empty(), target.getDepthTextureView(), OptionalDouble.empty())) {
            RenderSystem.bindDefaultUniforms(pass);
            for (Ready ghost : ready) {
                pass.setVertexBuffer(0, ghost.mesh().vertices().slice());
                pass.setIndexBuffer(indexBuffer, indices.type());
                drawWith(pass, HIDDEN, ghost.hidden(), ghost.mesh(), atlas, minecraft);
                drawWith(pass, DEPTH, ghost.depth(), ghost.mesh(), atlas, minecraft);
                drawWith(pass, SURFACE, ghost.surface(), ghost.mesh(), atlas, minecraft);
            }
        }
    }

    private static void drawWith(RenderPass pass, RenderPipeline pipeline, GpuBufferSlice transform, GhostMesh mesh,
                                 AbstractTexture atlas, Minecraft minecraft) {
        pass.setPipeline(RenderSystem.getCompiledPipeline(pipeline));
        pass.setUniform("DynamicTransforms", transform);
        pass.setUniform("Sampler0", atlas.getTextureView(), atlas.getSampler());
        pass.setUniform("Sampler2", minecraft.gameRenderer.lightmap(), RenderSystem.getSamplerCache().getClampToEdge(FilterMode.LINEAR));
        pass.drawIndexed(mesh.indexCount(), 1, 0, 0, 0);
    }
}
