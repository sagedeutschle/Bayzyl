package com.bayzyl.blender.client.edit;

import com.bayzyl.blender.geometry.Box;
import com.bayzyl.blender.geometry.Placement;
import com.bayzyl.blender.protocol.BlenderProtocol;

/**
 * A build that has been picked up but not set down: how far it has been moved, turned and mirrored so far. Keys,
 * typed distances and dragged arrows all change the same few numbers here, and {@link #placement()} says where every
 * block would go.
 */
public final class HeldBuild {
    private static final int MAX_DIGITS = 7;
    private static final int FARTHEST = 20_000_000;

    private final boolean clipboard;
    private final Box source;
    private final int[] moved = new int[3];
    private final int[] dragStart = new int[3];
    private double homeX;
    private double homeY;
    private double homeZ;
    private int turns;
    private boolean flipX;
    private boolean flipY;
    private boolean flipZ;
    private boolean copy;
    private int copies = 1;
    private Axis lock;
    private Axis typingAxis;
    private String digits = "";
    private boolean negative;

    private HeldBuild(Box source, boolean clipboard) {
        this.source = source;
        this.clipboard = clipboard;
        Vec middle = SideHandles.middle(source);
        homeX = middle.x();
        homeY = middle.y();
        homeZ = middle.z();
    }

    /** Picks up blocks that are standing in the world. */
    public static HeldBuild selection(Box box) {
        return new HeldBuild(box, false);
    }

    /** Picks up the clipboard. It has no place of its own until {@link #standOn}. */
    public static HeldBuild clipboard(int sizeX, int sizeY, int sizeZ) {
        return new HeldBuild(new Box(0, 0, 0, sizeX - 1, sizeY - 1, sizeZ - 1), true);
    }

    /** Centres a clipboard over a block, with its lowest layer in that block, however far it was moved before. */
    public void standOn(int x, int y, int z) {
        stopTyping();
        java.util.Arrays.fill(moved, 0);
        homeX = x + 0.5;
        homeY = y + source.sizeY() / 2.0;
        homeZ = z + 0.5;
    }

    /**
     * Puts a clipboard against a surface.
     *
     * @param x    the free block in front of the surface
     * @param outX which way the surface faces, one step along one axis
     */
    public void standAgainst(int x, int y, int z, int outX, int outY, int outZ) {
        Box size = placement().destination();
        standOn(x + besides(size.sizeX(), outX), outY < 0 ? y - size.sizeY() + 1 : y, z + besides(size.sizeZ(), outZ));
    }

    /** How far the middle of something must be from a wall for its near side to touch it. */
    private static int besides(int size, int out) {
        return out > 0 ? size / 2 : out < 0 ? -((size - 1) / 2) : 0;
    }

    public boolean isClipboard() {
        return clipboard;
    }

    public Box source() {
        return source;
    }

    public Placement placement() {
        boolean sideways = turns % 2 != 0;
        int sizeX = sideways ? source.sizeZ() : source.sizeX();
        int sizeZ = sideways ? source.sizeX() : source.sizeZ();
        return new Placement(source, corner(homeX + moved[0], sizeX), corner(homeY + moved[1], source.sizeY()),
                corner(homeZ + moved[2], sizeZ), turns, flipX, flipY, flipZ);
    }

    /** A build whose sides differ by an odd number turns about a point half a block off, so this rounds one way. */
    private static int corner(double middle, int size) {
        return (int) Math.floor(middle - size / 2.0 + 1e-6);
    }

    /** True if setting it down now would change nothing. */
    public boolean unchanged() {
        return !clipboard && placement().isIdentity();
    }

    public Axis lock() {
        return lock;
    }

    /** Locks movement to an axis, or frees it if it was already locked there. */
    public void toggleLock(Axis axis) {
        lock = lock == axis ? null : axis;
        stopTyping();
    }

    /** The axis a typed number applies to, or null when none is being typed. */
    public Axis typingAxis() {
        return typingAxis;
    }

    /**
     * Takes a digit or a minus sign. The number applies to the locked axis, or else moves away from the viewer.
     *
     * @return false if the key is not part of a number
     */
    public boolean type(char key, Facing facing) {
        boolean minus = key == '-';
        if (!minus && (key < '0' || key > '9')) {
            return false;
        }
        if (typingAxis == null) {
            typingAxis = lock != null ? lock : facing.axis();
            negative = minus && digits.isEmpty() ? distance() < 0 : lock == null && facing.sign() < 0;
        }
        if (minus) {
            negative = !negative;
            if (digits.isEmpty()) {
                moved[typingAxis.ordinal()] = -distance();
                return true;
            }
        } else if (digits.length() < MAX_DIGITS) {
            digits += key;
        }
        applyTyped();
        return true;
    }

    /** Removes the last typed digit. Returns false when nothing is being typed. */
    public boolean backspace() {
        if (typingAxis == null || digits.isEmpty()) {
            return false;
        }
        digits = digits.substring(0, digits.length() - 1);
        applyTyped();
        return true;
    }

    private int distance() {
        return moved[typingAxis.ordinal()];
    }

    private void applyTyped() {
        int value = digits.isEmpty() ? 0 : Integer.parseInt(digits);
        moved[typingAxis.ordinal()] = negative ? -value : value;
    }

    private void stopTyping() {
        typingAxis = null;
        digits = "";
        negative = false;
    }

    /** Remembers where things are, so that a drag is measured from here. */
    public void beginDrag() {
        stopTyping();
        System.arraycopy(moved, 0, dragStart, 0, moved.length);
    }

    /** Moves along one axis to a distance from where the drag began. NaN, meaning no reading, changes nothing. */
    public void dragAlong(Axis axis, double distance) {
        if (!Double.isNaN(distance)) {
            moved[axis.ordinal()] = limit(dragStart[axis.ordinal()] + Math.round(distance));
        }
    }

    /** Moves along two axes, leaving {@code except} alone. A null exception moves along all three. */
    public void dragBy(Vec distance, Axis except) {
        for (Axis axis : Axis.values()) {
            if (axis != except) {
                dragAlong(axis, distance.get(axis));
            }
        }
    }

    public void moveBy(int x, int y, int z) {
        stopTyping();
        moved[0] = limit((long) moved[0] + x);
        moved[1] = limit((long) moved[1] + y);
        moved[2] = limit((long) moved[2] + z);
    }

    private static int limit(long distance) {
        return (int) Math.clamp(distance, -FARTHEST, FARTHEST);
    }

    public void turn(int quarterTurns) {
        turns = Math.floorMod(turns + quarterTurns, 4);
    }

    public int turns() {
        return turns;
    }

    /** Mirrors what is on screen along a world axis. */
    public void flip(Axis axis) {
        // The placement mirrors before it turns, so after an odd number of turns the two flat axes have swapped.
        boolean swapped = turns % 2 != 0;
        switch (axis) {
            case X -> {
                flipX ^= !swapped;
                flipZ ^= swapped;
            }
            case Y -> flipY = !flipY;
            case Z -> {
                flipZ ^= !swapped;
                flipX ^= swapped;
            }
        }
    }

    public boolean isCopy() {
        return copy;
    }

    public void toggleCopy() {
        copy = !copy;
        copies = 1;
    }

    public int copies() {
        return copies;
    }

    /** Changes how many copies stand in a line. Returns false for a move, which has none. */
    public boolean addCopy(int change) {
        if (!copy) {
            return false;
        }
        copies = Math.clamp(copies + change, 1, BlenderProtocol.MAX_COPIES);
        return true;
    }

    /** One line that says what setting it down would do, such as {@code Move  X +24  turned 90°}. */
    public String readout() {
        StringBuilder text = new StringBuilder(clipboard ? "Paste" : copy ? "Copy" : "Move");
        for (Axis axis : Axis.values()) {
            int distance = moved[axis.ordinal()];
            if (distance != 0) {
                text.append("  ").append(axis).append(distance > 0 ? " +" : " ").append(distance);
            }
        }
        if (turns != 0) {
            text.append("  turned ").append(turns * 90).append('°');
        }
        boolean swapped = turns % 2 != 0;
        String flips = (swapped ? flipZ : flipX) ? "X" : "";
        flips += flipY ? "Y" : "";
        flips += (swapped ? flipX : flipZ) ? "Z" : "";
        if (!flips.isEmpty()) {
            text.append("  flipped ").append(String.join(" and ", flips.split("")));
        }
        if (copies > 1) {
            text.append("  ").append(copies).append(" in a line");
        }
        return text.toString();
    }
}
