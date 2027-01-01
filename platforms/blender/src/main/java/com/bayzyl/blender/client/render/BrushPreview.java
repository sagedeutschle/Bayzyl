package com.bayzyl.blender.client.render;

import com.bayzyl.blender.client.Editor;
import com.bayzyl.blender.client.view.Theme;
import com.bayzyl.blender.geometry.Box;
import com.bayzyl.blender.protocol.BlockVolume;
import com.bayzyl.blender.protocol.ServerMessage.Brush;
import com.bayzyl.blender.protocol.ServerMessage.BrushAim;
import com.bayzyl.blender.protocol.ServerMessage.ClipboardState;
import com.bayzyl.shape.ShapeOffsets;
import net.minecraft.client.Minecraft;
import net.minecraft.client.player.LocalPlayer;
import net.minecraft.core.BlockPos;
import net.minecraft.core.registries.BuiltInRegistries;
import net.minecraft.gizmos.Gizmos;
import net.minecraft.resources.Identifier;
import net.minecraft.world.level.block.Blocks;
import net.minecraft.world.level.block.state.BlockState;
import net.minecraft.world.phys.BlockHitResult;
import net.minecraft.world.phys.HitResult;
import net.minecraft.world.phys.Vec3;

/** Shows what the brush in the player's hand would do if they clicked now. */
public final class BrushPreview {
    /** The widest shape shown block by block. Beyond it only the size is outlined. */
    private static final int MAX_CELLS = 4_000_000;

    private record Shape(Brush brush) {
    }

    private record Contents(BlockVolume volume) {
    }

    private final Editor editor;
    private final GhostRenderer ghosts;
    private final GhostSlot slot = new GhostSlot();

    public BrushPreview(Editor editor, GhostRenderer ghosts) {
        this.editor = editor;
        this.ghosts = ghosts;
    }

    public void show(float partialTick) {
        LocalPlayer player = Minecraft.getInstance().player;
        Brush brush = editor.session().brush(player.getInventory().getSelectedSlot());
        if (brush == null) {
            slot.clear();
            return;
        }
        BlockPos anchor = anchor(player, brush, partialTick);
        if (anchor == null) {
            return;
        }
        switch (brush.shape()) {
            case SPHERE, HOLLOW_SPHERE, CYLINDER, HOLLOW_CYLINDER, PYRAMID, HOLLOW_PYRAMID -> showShape(brush, anchor);
            case BALL -> showRings(anchor, brush.radiusX(), true);
            case DISC -> showRings(anchor, brush.radiusX(), false);
            case CLIPBOARD -> showClipboard(anchor);
            case OTHER -> {
                if (brush.radiusX() > 0) {
                    showRings(anchor, brush.radiusX(), false);
                }
            }
            case WAND -> slot.clear();
        }
    }

    /** The block the plugin will work around. This follows the plugin's own rules for each aim. */
    private BlockPos anchor(LocalPlayer player, Brush brush, float partialTick) {
        return switch (brush.aim()) {
            case FEET -> player.blockPosition();
            case EYES -> BlockPos.containing(player.getEyePosition());
            case SELECTION_CENTER -> {
                Box box = editor.session().selectionBox();
                yield box == null ? null : new BlockPos((box.minX() + box.maxX()) / 2, (box.minY() + box.maxY()) / 2,
                        (box.minZ() + box.maxZ()) / 2);
            }
            case FIRST_NOT_AIR -> firstNotAir(player, brush.reach(), partialTick);
            case TARGET_BLOCK, AGAINST_FACE -> {
                if (!(player.pick(brush.reach(), partialTick, false) instanceof BlockHitResult hit)
                        || hit.getType() != HitResult.Type.BLOCK) {
                    yield null;
                }
                yield brush.aim() == BrushAim.TARGET_BLOCK ? hit.getBlockPos() : hit.getBlockPos().relative(hit.getDirection());
            }
        };
    }

    /** Follows the line of sight in quarter steps, exactly as the plugin does for erasers and terrain brushes. */
    private static BlockPos firstNotAir(LocalPlayer player, int reach, float partialTick) {
        Minecraft minecraft = Minecraft.getInstance();
        if (minecraft.hitResult instanceof BlockHitResult hit && hit.getType() == HitResult.Type.BLOCK) {
            return hit.getBlockPos();
        }
        Vec3 eye = player.getEyePosition(partialTick);
        Vec3 look = player.getViewVector(partialTick);
        for (double distance = 0.25; distance <= reach; distance += 0.25) {
            BlockPos at = BlockPos.containing(eye.add(look.scale(distance)));
            if (!minecraft.level.getBlockState(at).isAir()) {
                return at;
            }
        }
        return null;
    }

    private void showShape(Brush brush, BlockPos anchor) {
        long cells = (2L * brush.radiusX() + 1) * (2L * brush.radiusZ() + 1) * Math.max(2L * brush.radiusY() + 1, brush.height());
        BlockState block = mainBlock(brush.material());
        if (cells > MAX_CELLS || block.isAir()) {
            showRings(anchor, brush.radiusX(), brush.height() == 0);
            return;
        }
        GhostMesh mesh = slot.get(new Shape(brush),
                () -> GhostMesh.build(() -> GhostBlocks.shape(offsets(brush), block), null, anchor));
        if (mesh != null) {
            BlockPos corner = anchor.offset(mesh.corner());
            ghosts.show(mesh, corner.getX(), corner.getY(), corner.getZ(),
                    brush.masked() ? GhostRenderer.MASKED_BRUSH : GhostRenderer.BRUSH);
        }
    }

    static long[] offsets(Brush brush) {
        if (brush.mixed()) {
            return mixedOffsets(brush);
        }
        return switch (brush.shape()) {
            case SPHERE -> ShapeOffsets.sphere(brush.radiusX(), brush.radiusY(), brush.radiusZ(), false);
            case HOLLOW_SPHERE -> ShapeOffsets.sphere(brush.radiusX(), brush.radiusY(), brush.radiusZ(), true);
            case CYLINDER -> ShapeOffsets.cylinder(brush.radiusX(), brush.radiusZ(), brush.height(), false);
            case HOLLOW_CYLINDER -> ShapeOffsets.cylinder(brush.radiusX(), brush.radiusZ(), brush.height(), true);
            case PYRAMID -> ShapeOffsets.pyramid(brush.radiusX(), false);
            case HOLLOW_PYRAMID -> ShapeOffsets.pyramid(brush.radiusX(), true);
            case BALL -> ShapeOffsets.ball(brush.radiusX());
            case DISC -> ShapeOffsets.disc(brush.radiusX());
            case OTHER, CLIPBOARD, WAND -> new long[0];
        };
    }

    private static long[] mixedOffsets(Brush brush) {
        return switch (brush.shape()) {
            case SPHERE -> ShapeOffsets.mixedSphere(brush.radiusX(), brush.radiusY(), brush.radiusZ(), false);
            case HOLLOW_SPHERE -> ShapeOffsets.mixedSphere(brush.radiusX(), brush.radiusY(), brush.radiusZ(), true);
            case CYLINDER -> ShapeOffsets.mixedCylinder(brush.radiusX(), brush.radiusZ(), brush.height(), false);
            case HOLLOW_CYLINDER -> ShapeOffsets.mixedCylinder(brush.radiusX(), brush.radiusZ(), brush.height(), true);
            case PYRAMID -> ShapeOffsets.mixedPyramid(brush.radiusX(), false);
            case HOLLOW_PYRAMID -> ShapeOffsets.mixedPyramid(brush.radiusX(), true);
            case BALL, DISC, OTHER, CLIPBOARD, WAND -> new long[0];
        };
    }

    private void showClipboard(BlockPos anchor) {
        ClipboardState clipboard = editor.session().clipboard();
        if (!clipboard.present()) {
            slot.clear();
            return;
        }
        int x = anchor.getX() + clipboard.offsetX();
        int y = anchor.getY() + clipboard.offsetY();
        int z = anchor.getZ() + clipboard.offsetZ();
        editor.session().wantClipboardBlocks();
        BlockVolume volume = editor.session().clipboardBlocks();
        if (volume != null) {
            GhostMesh mesh = slot.get(new Contents(volume), () -> GhostMesh.build(() -> GhostBlocks.of(volume), null, anchor));
            if (mesh != null) {
                ghosts.show(mesh, x, y, z, GhostRenderer.HOLDING);
            }
        }
        WorldOverlay.outline(new Box(x, y, z, x + clipboard.sizeX() - 1, y + clipboard.sizeY() - 1, z + clipboard.sizeZ() - 1),
                Theme.ACCENT, 2);
    }

    /** Circles around a target. Upright ones are added for brushes that work in every direction. */
    private void showRings(BlockPos anchor, int radius, boolean allAround) {
        slot.clear();
        Vec3 middle = Vec3.atCenterOf(anchor);
        double reach = radius + 0.5;
        ring(middle, new Vec3(reach, 0, 0), new Vec3(0, 0, reach));
        if (allAround) {
            ring(middle, new Vec3(reach, 0, 0), new Vec3(0, reach, 0));
            ring(middle, new Vec3(0, 0, reach), new Vec3(0, reach, 0));
        }
    }

    private static void ring(Vec3 middle, Vec3 one, Vec3 other) {
        int parts = 48;
        Vec3 last = middle.add(one);
        for (int part = 1; part <= parts; part++) {
            double angle = 2 * Math.PI * part / parts;
            Vec3 next = middle.add(one.scale(Math.cos(angle))).add(other.scale(Math.sin(angle)));
            Gizmos.line(last, next, Theme.ACCENT, 2.5f);
            Gizmos.line(last, next, Theme.withAlpha(Theme.ACCENT, 0.25), 2f).setAlwaysOnTop();
            last = next;
        }
    }

    /** The most common block of a mix such as {@code 60%stone,40%andesite}. */
    public static BlockState mainBlock(String material) {
        String best = material;
        double share = -1;
        for (String part : material.split(",")) {
            int percent = part.indexOf('%');
            double size = 100;
            if (percent > 0) {
                try {
                    size = Double.parseDouble(part.substring(0, percent).trim());
                } catch (NumberFormatException notANumber) {
                    size = 0;
                }
            }
            if (size > share) {
                share = size;
                best = part.substring(percent + 1).trim();
            }
        }
        Identifier id = Identifier.tryParse(best.toLowerCase(java.util.Locale.ROOT));
        return id == null ? Blocks.CALCITE.defaultBlockState() : BuiltInRegistries.BLOCK.getOptional(id)
                .orElse(Blocks.CALCITE).defaultBlockState();
    }

    public void clear() {
        slot.clear();
    }
}
