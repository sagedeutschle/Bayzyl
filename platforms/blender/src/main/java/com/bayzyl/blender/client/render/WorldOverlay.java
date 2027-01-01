package com.bayzyl.blender.client.render;

import com.bayzyl.blender.client.Editor;
import com.bayzyl.blender.client.edit.ArrowHandles;
import com.bayzyl.blender.client.edit.Axis;
import com.bayzyl.blender.client.edit.Handle;
import com.bayzyl.blender.client.edit.HeldBuild;
import com.bayzyl.blender.client.edit.SideHandles;
import com.bayzyl.blender.client.edit.Vec;
import com.bayzyl.blender.client.view.Theme;
import com.bayzyl.blender.geometry.Box;
import com.bayzyl.blender.geometry.Face;
import com.bayzyl.blender.geometry.Placement;
import com.bayzyl.blender.protocol.ServerMessage.SelectionState;
import net.minecraft.gizmos.GizmoPrimitives;
import net.minecraft.gizmos.GizmoStyle;
import net.minecraft.gizmos.Gizmos;
import net.minecraft.gizmos.TextGizmo;
import net.minecraft.world.phys.AABB;
import net.minecraft.world.phys.Vec3;

/** Draws the selection, the held build's outline, and the handles, using the game's own in-world drawing tools. */
public final class WorldOverlay {
    /** Lines sit this far outside the blocks so they do not flicker against them. */
    private static final double GAP = 0.012;
    private static final int CONE_SIDES = 14;
    /** The most ghost faces to draw in one frame. */
    private static final int MOST_FACES = 2_000_000;
    private static final int LOCK_REACH = 160;
    private static final int LOCK_PIECE = 8;

    private final Editor editor;
    private final GhostRenderer ghosts;
    private boolean handlesShown;
    private Handle grabbedHandle;
    private boolean dragging;
    private Face grabbedSide;

    public WorldOverlay(Editor editor, GhostRenderer ghosts) {
        this.editor = editor;
        this.ghosts = ghosts;
    }

    /**
     * Sets which handles to draw. The build view calls this; outside it nothing can be grabbed.
     *
     * @param handle what the mouse is over or dragging, or null
     * @param side   the side of the selection the mouse is over or pulling, or null
     */
    public void showHandles(boolean shown, Handle handle, Face side, boolean dragging) {
        this.handlesShown = shown;
        this.grabbedHandle = handle;
        this.grabbedSide = side;
        this.dragging = dragging;
    }

    public void draw(ViewState view) {
        HeldBuild held = editor.held();
        if (held == null) {
            drawSelection(view);
        } else {
            drawHeld(held, view);
        }
    }

    private void drawSelection(ViewState view) {
        SelectionState state = editor.session().selection();
        int color = 0xFF000000 | state.color();
        Box box = editor.selection();
        if (box == null) {
            if (state.first()) {
                corner(state.x1(), state.y1(), state.z1(), color);
            }
            if (state.second()) {
                corner(state.x2(), state.y2(), state.z2(), Theme.TEXT);
            }
            return;
        }
        outline(box, color, 3);
        Gizmos.cuboid(around(box), GizmoStyle.fill(Theme.withAlpha(color, 0.05)));
        if (state.complete() && box.equals(editor.session().selectionBox())) {
            corner(state.x1(), state.y1(), state.z1(), color);
            corner(state.x2(), state.y2(), state.z2(), Theme.TEXT);
        }
        if (handlesShown && editor.session().mayEdit()) {
            Vec middle = SideHandles.middle(box);
            double size = view.arrowSize(middle);
            drawSides(box, size, view.eye());
            drawArrows(middle, size);
        }
    }

    private void drawHeld(HeldBuild held, ViewState view) {
        Placement placement = held.placement();
        GhostMesh ghost = editor.heldGhost();
        if (!held.isClipboard()) {
            int from = held.isCopy() ? Theme.QUIET : Theme.LEAVING;
            Gizmos.cuboid(around(held.source()), GizmoStyle.strokeAndFill(Theme.withAlpha(from, 0.7), 2,
                    Theme.withAlpha(from, held.isCopy() ? 0.03 : 0.10)));
        }
        // Every copy costs the graphics card as much as the first. The last ones of a long line of large builds are outlines.
        int drawn = copiesShown(ghost);
        for (int number = 1; number <= held.copies(); number++) {
            Box at;
            try {
                at = placement.copy(number).destination();
            } catch (IllegalArgumentException pastTheEdge) {
                break;
            }
            if (number <= drawn) {
                ghosts.show(ghost, at.minX(), at.minY(), at.minZ(), GhostRenderer.HOLDING);
            }
            outline(at, Theme.ACCENT, number == 1 ? 3 : 2);
        }
        Vec middle = SideHandles.middle(placement.destination());
        if (!held.isClipboard() && !held.unchanged()) {
            Vec start = SideHandles.middle(held.source());
            Gizmos.line(at(start), at(middle), Theme.withAlpha(Theme.ACCENT, 0.5), 2).setAlwaysOnTop();
        }
        if (handlesShown && !editor.isPlacing()) {
            double size = view.arrowSize(middle);
            if (held.lock() != null) {
                drawLock(middle, held.lock());
            }
            drawArrows(middle, size);
        }
    }

    /** How many copies of a ghost are drawn with all their blocks. */
    public static int copiesShown(GhostMesh ghost) {
        return ghost == null ? 0 : Math.max(1, MOST_FACES / Math.max(1, ghost.faces()));
    }

    /** A line along the locked axis. It is made of short pieces, because fog tints a line by where its ends are. */
    private static void drawLock(Vec middle, Axis axis) {
        for (int from = -LOCK_REACH; from < LOCK_REACH; from += LOCK_PIECE) {
            Gizmos.line(at(middle.plus(axis.unit().times(from))), at(middle.plus(axis.unit().times(from + LOCK_PIECE))),
                    Theme.withAlpha(Theme.axis(axis), 0.8), 2).setAlwaysOnTop();
        }
    }

    private void drawSides(Box box, double size, Vec eye) {
        for (Face face : Face.values()) {
            if (!SideHandles.facesViewer(box, face, size, eye)) {
                continue;
            }
            Vec spot = SideHandles.spot(box, face, size);
            double half = size * SideHandles.HALF;
            int color = face == grabbedSide ? Theme.GRABBED : Theme.TEXT;
            Gizmos.line(at(SideHandles.onSide(box, face)), at(spot), Theme.withAlpha(color, 0.6), 1.5f).setAlwaysOnTop();
            Gizmos.cuboid(new AABB(spot.x() - half, spot.y() - half, spot.z() - half, spot.x() + half, spot.y() + half,
                    spot.z() + half), GizmoStyle.strokeAndFill(0xFF1B2420, 2, color)).setAlwaysOnTop();
        }
    }

    private void drawArrows(Vec middle, double size) {
        for (Handle handle : Handle.values()) {
            int color = colorOf(handle);
            Gizmos.addGizmo((draw, alpha) -> drawHandle(draw, handle, middle, size, color)).setAlwaysOnTop();
        }
        for (Axis axis : Axis.values()) {
            Vec spot = middle.plus(axis.unit().times(size * (ArrowHandles.ARROW_TIP + 0.17)));
            Gizmos.billboardText(axis.name(), at(spot), TextGizmo.Style.forColorAndCentered(Theme.axis(axis))
                    .withScale((float) (size * 0.55))).setAlwaysOnTop();
        }
    }

    private int colorOf(Handle handle) {
        if (handle == grabbedHandle) {
            return Theme.GRABBED;
        }
        int color = switch (handle) {
            case CENTER -> Theme.TEXT;
            case RING -> Theme.AXIS_Y;
            case ARROW_X, ARROW_Y, ARROW_Z -> Theme.axis(handle.along());
            case SQUARE_XY, SQUARE_XZ, SQUARE_YZ -> Theme.axis(handle.across());
        };
        double strength = handle == Handle.RING ? 0.75 : handle.across() != null ? 0.55 : 1;
        return Theme.withAlpha(color, dragging ? strength * 0.35 : strength);
    }

    private static void drawHandle(GizmoPrimitives draw, Handle handle, Vec middle, double size, int color) {
        switch (handle) {
            case CENTER -> draw.addPoint(at(middle), color, 13);
            case ARROW_X, ARROW_Y, ARROW_Z -> {
                Vec axis = handle.along().unit();
                Vec neck = middle.plus(axis.times(size * ArrowHandles.ARROW_NECK));
                draw.addLine(at(middle.plus(axis.times(size * ArrowHandles.ARROW_START))), at(neck), color, 5);
                drawCone(draw, neck, axis, size * (ArrowHandles.ARROW_TIP - ArrowHandles.ARROW_NECK), size * 0.085, color);
            }
            case SQUARE_XY, SQUARE_XZ, SQUARE_YZ -> {
                Axis across = handle.across();
                Vec one = Axis.values()[(across.ordinal() + 1) % 3].unit();
                Vec other = Axis.values()[(across.ordinal() + 2) % 3].unit();
                Vec3[] corners = new Vec3[4];
                double[][] at = {{ArrowHandles.SQUARE_NEAR, ArrowHandles.SQUARE_NEAR}, {ArrowHandles.SQUARE_FAR, ArrowHandles.SQUARE_NEAR},
                        {ArrowHandles.SQUARE_FAR, ArrowHandles.SQUARE_FAR}, {ArrowHandles.SQUARE_NEAR, ArrowHandles.SQUARE_FAR}};
                for (int i = 0; i < 4; i++) {
                    corners[i] = at(middle.plus(one.times(size * at[i][0])).plus(other.times(size * at[i][1])));
                }
                draw.addQuad(corners[0], corners[1], corners[2], corners[3], color);
            }
            case RING -> {
                for (int degrees = 0; degrees < 360; degrees += 6) {
                    draw.addLine(at(ArrowHandles.onRing(middle, size, degrees)), at(ArrowHandles.onRing(middle, size, degrees + 6)), color, 4);
                }
            }
        }
    }

    private static void drawCone(GizmoPrimitives draw, Vec base, Vec axis, double length, double radius, int color) {
        Vec one = axis.cross(Math.abs(axis.y()) > 0.5 ? new Vec(1, 0, 0) : new Vec(0, 1, 0)).normalized();
        Vec other = axis.cross(one);
        Vec3[] side = new Vec3[CONE_SIDES + 2];
        side[0] = at(base.plus(axis.times(length)));
        for (int i = 0; i <= CONE_SIDES; i++) {
            double angle = 2 * Math.PI * i / CONE_SIDES;
            side[i + 1] = at(base.plus(one.times(radius * Math.cos(angle))).plus(other.times(radius * Math.sin(angle))));
        }
        draw.addTriangleFan(side, color);
        Vec3[] bottom = side.clone();
        bottom[0] = at(base);
        draw.addTriangleFan(bottom, color);
    }

    /** A box around some blocks, clear where it can be seen and faint where the world hides it. */
    static void outline(Box box, int color, float width) {
        Gizmos.cuboid(around(box), GizmoStyle.stroke(color, width));
        Gizmos.cuboid(around(box), GizmoStyle.stroke(Theme.withAlpha(color, 0.28), Math.max(1, width - 1))).setAlwaysOnTop();
    }

    private static void corner(int x, int y, int z, int color) {
        Gizmos.cuboid(around(new Box(x, y, z, x, y, z)), GizmoStyle.strokeAndFill(color, 2.5f, Theme.withAlpha(color, 0.18)));
    }

    private static AABB around(Box box) {
        return new AABB(box.minX() - GAP, box.minY() - GAP, box.minZ() - GAP, box.maxX() + 1 + GAP, box.maxY() + 1 + GAP,
                box.maxZ() + 1 + GAP);
    }

    private static Vec3 at(Vec point) {
        return new Vec3(point.x(), point.y(), point.z());
    }
}
