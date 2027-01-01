package com.bayzyl.blender.client.view;

import com.bayzyl.blender.client.edit.Axis;

/** Colours, as alpha-red-green-blue. Near-black panels, silver text and one quiet green. */
public final class Theme {
    public static final int PANEL = 0xE80B100E;
    public static final int PANEL_EDGE = 0xFF26332D;
    public static final int FIELD = 0xFF141B18;
    public static final int FIELD_HOVER = 0xFF1E2923;
    public static final int FIELD_ON = 0xFF24402F;
    public static final int TEXT = 0xFFD8DFDB;
    public static final int QUIET = 0xFF84938B;
    public static final int FAINT = 0xFF55625B;
    public static final int ACCENT = 0xFF8FE3AE;
    public static final int BAD = 0xFFF0958A;

    public static final int AXIS_X = 0xFFE5565B;
    public static final int AXIS_Y = 0xFF52C26E;
    public static final int AXIS_Z = 0xFF4F8DFF;
    /** Whatever the mouse is over or dragging. */
    public static final int GRABBED = 0xFFFFD447;
    /** The place a build is leaving. */
    public static final int LEAVING = 0xFFE0796A;

    private Theme() {
    }

    public static int axis(Axis axis) {
        return switch (axis) {
            case X -> AXIS_X;
            case Y -> AXIS_Y;
            case Z -> AXIS_Z;
        };
    }

    public static int withAlpha(int color, double alpha) {
        return (int) Math.round(alpha * 255) << 24 | color & 0xFFFFFF;
    }
}
