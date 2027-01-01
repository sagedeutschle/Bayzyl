package com.bayzyl.blender.client.render;

import com.mojang.logging.LogUtils;
import net.minecraft.client.Minecraft;
import org.slf4j.Logger;

import java.util.concurrent.CompletableFuture;
import java.util.function.Supplier;

/** Holds one ghost and rebuilds it when what it should show changes. It never hands out an outdated one. */
public final class GhostSlot {
    private static final Logger LOGGER = LogUtils.getLogger();

    /** New resource packs bring new block models, and a ghost made from the old ones would show the wrong textures. */
    private record Subject(Object wanted, Object models) {
    }

    private Subject shown;
    private GhostMesh mesh;
    private CompletableFuture<GhostMesh.Built> loading;
    private boolean failed;

    /**
     * Returns the ghost for {@code wanted}, or null while it is still being built. Only on the render thread.
     *
     * @param wanted identifies what to show. An equal value means nothing changed
     */
    public GhostMesh get(Object wanted, Supplier<CompletableFuture<GhostMesh.Built>> build) {
        Subject subject = new Subject(wanted, Minecraft.getInstance().getModelManager().getBlockStateModelSet());
        if (!subject.equals(shown)) {
            clear();
            shown = subject;
            loading = build.get();
        }
        if (loading != null && loading.isDone()) {
            CompletableFuture<GhostMesh.Built> done = loading;
            loading = null;
            try {
                mesh = done.join().upload();
            } catch (RuntimeException problem) {
                failed = true;
                LOGGER.error("Could not build a ghost", problem);
            }
        }
        return mesh;
    }

    public boolean isLoading() {
        return loading != null;
    }

    /** True if the ghost last asked for could not be made. */
    public boolean hasFailed() {
        return failed;
    }

    public void clear() {
        shown = null;
        failed = false;
        if (mesh != null) {
            mesh.close();
            mesh = null;
        }
        if (loading != null) {
            loading.thenAccept(GhostMesh.Built::close);
            loading = null;
        }
    }
}
