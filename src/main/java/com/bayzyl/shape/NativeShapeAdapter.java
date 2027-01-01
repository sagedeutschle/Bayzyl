package com.bayzyl.shape;

import com.bayzyl.BlockDistribution;
import com.bayzyl.CylinderRequest;
import com.bayzyl.PyramidRequest;
import com.bayzyl.SphereRequest;
import com.bayzyl.safety.OperationLimits;
import com.bayzyl.safety.WorkEstimate;
import org.bukkit.Location;
import org.bukkit.Material;
import org.bukkit.World;
import org.bukkit.block.Block;
import org.bukkit.block.data.BlockData;
import org.bukkit.entity.Player;

import java.util.ArrayList;
import java.util.List;

public final class NativeShapeAdapter implements ShapeAdapter {
    @Override
    public String getName() {
        return "bayzyl-native";
    }

    @Override
    public WorkEstimate estimateSphere(SphereRequest request) {
        return OperationLimits.estimateSphere(request.radiusX(), request.radiusY(), request.radiusZ());
    }

    @Override
    public WorkEstimate estimateCylinder(CylinderRequest request) {
        return OperationLimits.estimateCylinder(request.radiusX(), request.radiusZ(), request.height());
    }

    @Override
    public WorkEstimate estimatePyramid(PyramidRequest request) {
        return OperationLimits.estimatePyramid(request.size());
    }

    @Override
    public ShapeBounds sphereBounds(Location anchor, SphereRequest request) {
        requireWithinHardLimit(estimateSphere(request));
        return new ShapeBounds(
                anchor.getBlockX() - request.radiusX(),
                anchor.getBlockY() - request.radiusY(),
                anchor.getBlockZ() - request.radiusZ(),
                anchor.getBlockX() + request.radiusX(),
                anchor.getBlockY() + request.radiusY(),
                anchor.getBlockZ() + request.radiusZ()
        );
    }

    @Override
    public ShapeBounds cylinderBounds(Location anchor, CylinderRequest request) {
        requireWithinHardLimit(estimateCylinder(request));
        return new ShapeBounds(
                anchor.getBlockX() - request.radiusX(),
                anchor.getBlockY(),
                anchor.getBlockZ() - request.radiusZ(),
                anchor.getBlockX() + request.radiusX(),
                anchor.getBlockY() + Math.max(0, request.height() - 1),
                anchor.getBlockZ() + request.radiusZ()
        );
    }

    @Override
    public ShapeBounds pyramidBounds(Location anchor, PyramidRequest request) {
        requireWithinHardLimit(estimatePyramid(request));
        return new ShapeBounds(
                anchor.getBlockX() - request.size(),
                anchor.getBlockY(),
                anchor.getBlockZ() - request.size(),
                anchor.getBlockX() + request.size(),
                anchor.getBlockY() + request.size(),
                anchor.getBlockZ() + request.size()
        );
    }

    @Override
    public int createSphere(Player player, Location anchor, SphereRequest request) {
        requireWithinHardLimit(estimateSphere(request));
        return placeShape(anchor, request.distribution(), generateSphereOffsets(
                request.radiusX(), request.radiusY(), request.radiusZ(), request.hollow()));
    }

    @Override
    public int createCylinder(Player player, Location anchor, CylinderRequest request) {
        requireWithinHardLimit(estimateCylinder(request));
        return placeShape(anchor, request.distribution(), generateCylinderOffsets(
                request.radiusX(), request.radiusZ(), request.height(), request.hollow()));
    }

    @Override
    public int createPyramid(Player player, Location anchor, PyramidRequest request) {
        requireWithinHardLimit(estimatePyramid(request));
        return placeShape(anchor, request.distribution(), generatePyramidOffsets(request.size(), request.hollow()));
    }

    private void requireWithinHardLimit(WorkEstimate estimate) {
        if (estimate.hardRejected()) {
            throw new IllegalArgumentException(estimate.reason());
        }
    }

    private int placeShape(Location anchor, BlockDistribution distribution, List<int[]> offsets) {
        World world = anchor.getWorld();
        if (world == null) {
            return 0;
        }

        int changed = 0;
        int baseX = anchor.getBlockX();
        int baseY = anchor.getBlockY();
        int baseZ = anchor.getBlockZ();

        for (int[] offset : offsets) {
            Material material = distribution.pickRandom();
            BlockData placedData = material.createBlockData();
            Block block = world.getBlockAt(baseX + offset[0], baseY + offset[1], baseZ + offset[2]);
            BlockData before = block.getBlockData();
            if (before.matches(placedData)) {
                continue;
            }
            block.setBlockData(placedData, false);
            changed++;
        }

        return changed;
    }

    // Package-private so tests can check the generated geometry without a live world.
    List<int[]> generateSphereOffsets(int radiusX, int radiusY, int radiusZ, boolean hollow) {
        return decodeOffsets(ShapeOffsets.sphere(radiusX, radiusY, radiusZ, hollow));
    }

    // Package-private so tests can check the generated geometry without a live world.
    List<int[]> generateCylinderOffsets(int radiusX, int radiusZ, int height, boolean hollow) {
        return decodeOffsets(ShapeOffsets.cylinder(radiusX, radiusZ, height, hollow));
    }

    // Package-private so tests can check the generated geometry without a live world.
    List<int[]> generatePyramidOffsets(int size, boolean hollow) {
        return decodeOffsets(ShapeOffsets.pyramid(size, hollow));
    }

    private List<int[]> decodeOffsets(long[] packed) {
        List<int[]> offsets = new ArrayList<>(packed.length);
        for (long offset : packed) {
            offsets.add(new int[]{ShapeOffsets.x(offset), ShapeOffsets.y(offset), ShapeOffsets.z(offset)});
        }
        return offsets;
    }
}
