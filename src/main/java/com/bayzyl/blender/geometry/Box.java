package com.bayzyl.blender.geometry;

/** A box of whole blocks. Both corners belong to it. */
public record Box(int minX, int minY, int minZ, int maxX, int maxY, int maxZ) {
    public Box {
        if (minX > maxX || minY > maxY || minZ > maxZ) {
            throw new IllegalArgumentException("Box corners are the wrong way round.");
        }
        if ((long) maxX - minX >= Integer.MAX_VALUE || (long) maxY - minY >= Integer.MAX_VALUE
                || (long) maxZ - minZ >= Integer.MAX_VALUE) {
            throw new IllegalArgumentException("Box is too large.");
        }
    }

    public static Box between(int x1, int y1, int z1, int x2, int y2, int z2) {
        return new Box(Math.min(x1, x2), Math.min(y1, y2), Math.min(z1, z2),
                Math.max(x1, x2), Math.max(y1, y2), Math.max(z1, z2));
    }

    public int sizeX() {
        return maxX - minX + 1;
    }

    public int sizeY() {
        return maxY - minY + 1;
    }

    public int sizeZ() {
        return maxZ - minZ + 1;
    }

    /** The number of blocks, or {@link Long#MAX_VALUE} if that does not fit a long. */
    public long volume() {
        try {
            return Math.multiplyExact(Math.multiplyExact((long) sizeX(), sizeY()), sizeZ());
        } catch (ArithmeticException tooMany) {
            return Long.MAX_VALUE;
        }
    }

    public boolean contains(int x, int y, int z) {
        return x >= minX && x <= maxX && y >= minY && y <= maxY && z >= minZ && z <= maxZ;
    }

    /** The same box with some more blocks around it on every side. */
    public Box grown(int by) {
        return new Box(minX - by, minY - by, minZ - by, maxX + by, maxY + by, maxZ + by);
    }

    public boolean overlaps(Box other) {
        return minX <= other.maxX && maxX >= other.minX && minY <= other.maxY && maxY >= other.minY
                && minZ <= other.maxZ && maxZ >= other.minZ;
    }

    public Box shifted(int dx, int dy, int dz) {
        try {
            return new Box(Math.addExact(minX, dx), Math.addExact(minY, dy), Math.addExact(minZ, dz),
                    Math.addExact(maxX, dx), Math.addExact(maxY, dy), Math.addExact(maxZ, dz));
        } catch (ArithmeticException ex) {
            throw new IllegalArgumentException("Box would leave the world.", ex);
        }
    }

    /** Moves one side to the given coordinate. The box never gets thinner than one block. */
    public Box withFace(Face face, int coordinate) {
        return switch (face) {
            case WEST -> new Box(Math.min(coordinate, maxX), minY, minZ, maxX, maxY, maxZ);
            case EAST -> new Box(minX, minY, minZ, Math.max(coordinate, minX), maxY, maxZ);
            case DOWN -> new Box(minX, Math.min(coordinate, maxY), minZ, maxX, maxY, maxZ);
            case UP -> new Box(minX, minY, minZ, maxX, Math.max(coordinate, minY), maxZ);
            case NORTH -> new Box(minX, minY, Math.min(coordinate, maxZ), maxX, maxY, maxZ);
            case SOUTH -> new Box(minX, minY, minZ, maxX, maxY, Math.max(coordinate, minZ));
        };
    }

    public int coordinate(Face face) {
        return switch (face) {
            case WEST -> minX;
            case EAST -> maxX;
            case DOWN -> minY;
            case UP -> maxY;
            case NORTH -> minZ;
            case SOUTH -> maxZ;
        };
    }
}
