package com.bayzyl.shape;

import java.util.ArrayList;
import java.util.Collection;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Set;

/**
 * The blocks each shape is made of, relative to its anchor. The native shape adapter places them and the client mod
 * previews them, so what a brush shows is what it does.
 */
public final class ShapeOffsets {
    private static final long BIAS = 1_048_576L;
    private static final long MASK = 0x1F_FFFFL;

    private ShapeOffsets() {
    }

    public static long pack(int x, int y, int z) {
        return (x + BIAS) << 42 | (y + BIAS) << 21 | (z + BIAS);
    }

    public static int x(long packed) {
        return (int) ((packed >> 42) - BIAS);
    }

    public static int y(long packed) {
        return (int) ((packed >> 21 & MASK) - BIAS);
    }

    public static int z(long packed) {
        return (int) ((packed & MASK) - BIAS);
    }

    public static long[] sphere(int radiusX, int radiusY, int radiusZ, boolean hollow) {
        Set<Long> offsets = new LinkedHashSet<>();
        double invX = 1.0 / (radiusX + 0.5);
        double invY = 1.0 / (radiusY + 0.5);
        double invZ = 1.0 / (radiusZ + 0.5);
        int ceilX = radiusX + 1;
        int ceilY = radiusY + 1;
        int ceilZ = radiusZ + 1;

        double nextX = 0.0;
        xLoop:
        for (int x = 0; x <= ceilX; x++) {
            double currX = nextX;
            nextX = (x + 1) * invX;
            double nextY = 0.0;
            yLoop:
            for (int y = 0; y <= ceilY; y++) {
                double currY = nextY;
                nextY = (y + 1) * invY;
                double nextZ = 0.0;
                for (int z = 0; z <= ceilZ; z++) {
                    double currZ = nextZ;
                    nextZ = (z + 1) * invZ;
                    if (lengthSq(currX, currY, currZ) > 1.0) {
                        if (z != 0) {
                            break;
                        }
                        if (y != 0) {
                            break yLoop;
                        }
                        break xLoop;
                    }
                    if (hollow
                            && lengthSq(nextX, currY, currZ) <= 1.0
                            && lengthSq(currX, nextY, currZ) <= 1.0
                            && lengthSq(currX, currY, nextZ) <= 1.0) {
                        continue;
                    }
                    addMirrored(offsets, x, y, z);
                    addMirrored(offsets, x, -y, z);
                }
            }
        }
        return toArray(offsets);
    }

    public static long[] cylinder(int radiusX, int radiusZ, int height, boolean hollow) {
        Set<Long> offsets = new LinkedHashSet<>();
        double invX = 1.0 / (radiusX + 0.5);
        double invZ = 1.0 / (radiusZ + 0.5);
        int ceilX = radiusX + 1;
        int ceilZ = radiusZ + 1;

        double nextX = 0.0;
        xLoop:
        for (int x = 0; x <= ceilX; x++) {
            double currX = nextX;
            nextX = (x + 1) * invX;
            double nextZ = 0.0;
            for (int z = 0; z <= ceilZ; z++) {
                double currZ = nextZ;
                nextZ = (z + 1) * invZ;
                if (lengthSq(currX, 0, currZ) > 1.0) {
                    if (z != 0) {
                        break;
                    }
                    break xLoop;
                }
                if (hollow && lengthSq(nextX, 0, currZ) <= 1.0 && lengthSq(currX, 0, nextZ) <= 1.0) {
                    continue;
                }
                for (int y = 0; y < height; y++) {
                    addMirrored(offsets, x, y, z);
                }
            }
        }
        return toArray(offsets);
    }

    public static long[] pyramid(int size, boolean hollow) {
        Set<Long> offsets = new LinkedHashSet<>();
        for (int y = 0; y <= size; y++) {
            int reach = size - y - 1;
            for (int x = 0; x <= reach; x++) {
                for (int z = 0; z <= reach; z++) {
                    if (hollow && z != reach && x != reach) {
                        continue;
                    }
                    addMirrored(offsets, x, y, z);
                }
            }
        }
        return toArray(offsets);
    }

    // Block mixes and masked shapes have always been built from the three sets of points below. They differ a little from
    // the ones above: pyramids are one block wider on every layer, and hollow shapes have more blocks at the diagonals.

    public static long[] mixedSphere(int radiusX, int radiusY, int radiusZ, boolean hollow) {
        List<Long> offsets = new ArrayList<>();
        for (int x = -radiusX - 1; x <= radiusX + 1; x++) {
            for (int y = -radiusY - 1; y <= radiusY + 1; y++) {
                for (int z = -radiusZ - 1; z <= radiusZ + 1; z++) {
                    if (insideEllipsoid(x, y, z, radiusX + 0.5, radiusY + 0.5, radiusZ + 0.5)
                            && !(hollow && insideEllipsoid(x, y, z, radiusX - 0.5, radiusY - 0.5, radiusZ - 0.5))) {
                        offsets.add(pack(x, y, z));
                    }
                }
            }
        }
        return toArray(offsets);
    }

    public static long[] mixedCylinder(int radiusX, int radiusZ, int height, boolean hollow) {
        List<Long> offsets = new ArrayList<>();
        for (int x = -radiusX - 1; x <= radiusX + 1; x++) {
            for (int z = -radiusZ - 1; z <= radiusZ + 1; z++) {
                if (insideEllipse(x, z, radiusX + 0.5, radiusZ + 0.5)
                        && !(hollow && insideEllipse(x, z, radiusX - 0.5, radiusZ - 0.5))) {
                    for (int y = 0; y < height; y++) {
                        offsets.add(pack(x, y, z));
                    }
                }
            }
        }
        return toArray(offsets);
    }

    public static long[] mixedPyramid(int size, boolean hollow) {
        List<Long> offsets = new ArrayList<>();
        for (int y = 0; y <= size; y++) {
            int reach = size - y;
            for (int x = -reach; x <= reach; x++) {
                for (int z = -reach; z <= reach; z++) {
                    if (!hollow || Math.abs(x) == reach || Math.abs(z) == reach) {
                        offsets.add(pack(x, y, z));
                    }
                }
            }
        }
        return toArray(offsets);
    }

    private static boolean insideEllipsoid(double x, double y, double z, double radiusX, double radiusY, double radiusZ) {
        return radiusX > 0 && radiusY > 0 && radiusZ > 0 && x * x / (radiusX * radiusX) + y * y / (radiusY * radiusY)
                + z * z / (radiusZ * radiusZ) <= 1.0;
    }

    private static boolean insideEllipse(double x, double z, double radiusX, double radiusZ) {
        return radiusX > 0 && radiusZ > 0 && x * x / (radiusX * radiusX) + z * z / (radiusZ * radiusZ) <= 1.0;
    }

    /** Every block within a radius, the way erasers, terrain and pattern brushes measure it. */
    public static long[] ball(int radius) {
        Set<Long> offsets = new LinkedHashSet<>();
        for (int x = 0; x <= radius; x++) {
            for (int y = 0; y <= radius; y++) {
                for (int z = 0; z <= radius; z++) {
                    if (x * x + y * y + z * z <= radius * radius) {
                        addMirrored(offsets, x, y, z);
                        addMirrored(offsets, x, -y, z);
                    }
                }
            }
        }
        return toArray(offsets);
    }

    /** A flat circle, the way surface brushes measure it. */
    public static long[] disc(int radius) {
        Set<Long> offsets = new LinkedHashSet<>();
        for (int x = 0; x <= radius; x++) {
            for (int z = 0; z <= radius; z++) {
                if (x * x + z * z <= radius * radius) {
                    addMirrored(offsets, x, 0, z);
                }
            }
        }
        return toArray(offsets);
    }

    private static void addMirrored(Set<Long> offsets, int x, int y, int z) {
        offsets.add(pack(x, y, z));
        offsets.add(pack(-x, y, z));
        offsets.add(pack(x, y, -z));
        offsets.add(pack(-x, y, -z));
    }

    private static double lengthSq(double x, double y, double z) {
        return x * x + y * y + z * z;
    }

    private static long[] toArray(Collection<Long> offsets) {
        long[] result = new long[offsets.size()];
        int index = 0;
        for (long offset : offsets) {
            result[index++] = offset;
        }
        return result;
    }
}
