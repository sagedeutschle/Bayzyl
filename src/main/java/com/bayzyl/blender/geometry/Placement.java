package com.bayzyl.blender.geometry;

/**
 * Where every block of a box goes: mirrored first, then turned, then set down with its lowest corner at
 * {@code (destX, destY, destZ)}.
 *
 * <p>The mod draws its ghost with this class and the plugin places blocks with it, so the two cannot disagree.
 * A quarter turn sends {@code (x, z)} to {@code (-z, x)}, which is clockwise seen from above and matches the rest
 * of Bayzyl.
 */
public record Placement(Box source, int destX, int destY, int destZ, int quarterTurns, boolean flipX, boolean flipY,
                        boolean flipZ) {
    public Placement {
        quarterTurns = Math.floorMod(quarterTurns, 4);
        int sizeX = quarterTurns % 2 == 0 ? source.sizeX() : source.sizeZ();
        int sizeZ = quarterTurns % 2 == 0 ? source.sizeZ() : source.sizeX();
        if ((long) destX + sizeX - 1 > Integer.MAX_VALUE || (long) destY + source.sizeY() - 1 > Integer.MAX_VALUE
                || (long) destZ + sizeZ - 1 > Integer.MAX_VALUE) {
            throw new IllegalArgumentException("Placement would leave the world.");
        }
    }

    /** A plain move, without turning or mirroring. */
    public static Placement shift(Box source, int dx, int dy, int dz) {
        Box moved = source.shifted(dx, dy, dz);
        return new Placement(source, moved.minX(), moved.minY(), moved.minZ(), 0, false, false, false);
    }

    public Box destination() {
        boolean sideways = quarterTurns % 2 != 0;
        int sizeX = sideways ? source.sizeZ() : source.sizeX();
        int sizeZ = sideways ? source.sizeX() : source.sizeZ();
        return new Box(destX, destY, destZ, destX + sizeX - 1, destY + source.sizeY() - 1, destZ + sizeZ - 1);
    }

    public int destX(int sourceX, int sourceZ) {
        int x = localX(sourceX);
        int z = localZ(sourceZ);
        return destX + switch (quarterTurns) {
            case 0 -> x;
            case 1 -> source.sizeZ() - 1 - z;
            case 2 -> source.sizeX() - 1 - x;
            default -> z;
        };
    }

    public int destY(int sourceY) {
        int y = sourceY - source.minY();
        return destY + (flipY ? source.sizeY() - 1 - y : y);
    }

    public int destZ(int sourceX, int sourceZ) {
        int x = localX(sourceX);
        int z = localZ(sourceZ);
        return destZ + switch (quarterTurns) {
            case 0 -> z;
            case 1 -> x;
            case 2 -> source.sizeZ() - 1 - z;
            default -> source.sizeX() - 1 - x;
        };
    }

    /** The source block that ends up at the given destination. Only meaningful inside {@link #destination()}. */
    public int sourceX(int atX, int atZ) {
        int x = atX - destX;
        int z = atZ - destZ;
        int local = switch (quarterTurns) {
            case 0 -> x;
            case 1 -> z;
            case 2 -> source.sizeX() - 1 - x;
            default -> source.sizeX() - 1 - z;
        };
        return source.minX() + (flipX ? source.sizeX() - 1 - local : local);
    }

    public int sourceY(int atY) {
        int y = atY - destY;
        return source.minY() + (flipY ? source.sizeY() - 1 - y : y);
    }

    public int sourceZ(int atX, int atZ) {
        int x = atX - destX;
        int z = atZ - destZ;
        int local = switch (quarterTurns) {
            case 0 -> z;
            case 1 -> source.sizeZ() - 1 - x;
            case 2 -> source.sizeZ() - 1 - z;
            default -> x;
        };
        return source.minZ() + (flipZ ? source.sizeZ() - 1 - local : local);
    }

    /** The nth copy in a line, where the first is this placement and each next one goes the same distance further. */
    public Placement copy(int number) {
        long steps = number - 1L;
        long x = destX + steps * ((long) destX - source.minX());
        long y = destY + steps * ((long) destY - source.minY());
        long z = destZ + steps * ((long) destZ - source.minZ());
        if (x != (int) x || y != (int) y || z != (int) z) {
            throw new IllegalArgumentException("Copies would leave the world.");
        }
        return new Placement(source, (int) x, (int) y, (int) z, quarterTurns, flipX, flipY, flipZ);
    }

    /** True when nothing would change. */
    public boolean isIdentity() {
        return quarterTurns == 0 && !flipX && !flipY && !flipZ && destX == source.minX() && destY == source.minY()
                && destZ == source.minZ();
    }

    private int localX(int sourceX) {
        int x = sourceX - source.minX();
        return flipX ? source.sizeX() - 1 - x : x;
    }

    private int localZ(int sourceZ) {
        int z = sourceZ - source.minZ();
        return flipZ ? source.sizeZ() - 1 - z : z;
    }
}
