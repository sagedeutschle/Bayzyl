package com.bayzyl.blender.client.render;

import com.bayzyl.blender.geometry.Box;
import com.bayzyl.blender.protocol.ServerMessage.Brush;
import com.bayzyl.blender.protocol.ServerMessage.BrushAim;
import com.bayzyl.blender.protocol.ServerMessage.BrushShape;
import com.bayzyl.shape.ShapeOffsets;
import net.minecraft.SharedConstants;
import net.minecraft.server.Bootstrap;
import net.minecraft.world.level.block.Blocks;
import org.junit.jupiter.api.BeforeAll;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.EnumSource;

import java.util.Set;
import java.util.TreeSet;

import static org.junit.jupiter.api.Assertions.assertEquals;

class BrushPreviewTest {
    @BeforeAll
    static void loadBlocks() {
        SharedConstants.tryDetectVersion();
        Bootstrap.bootStrap();
    }

    /** The plugin builds a shape by adding these offsets to the anchor, so the preview has to fill the very same blocks. */
    @ParameterizedTest
    @EnumSource(names = {"SPHERE", "HOLLOW_SPHERE", "CYLINDER", "HOLLOW_CYLINDER", "PYRAMID", "HOLLOW_PYRAMID"})
    void thePreviewFillsExactlyTheBlocksThePluginWill(BrushShape kind) {
        boolean cylinder = kind == BrushShape.CYLINDER || kind == BrushShape.HOLLOW_CYLINDER;
        for (boolean mixed : new boolean[]{false, true}) {
            Brush brush = new Brush(0, "", "stone", kind, BrushAim.TARGET_BLOCK, 5, cylinder ? 0 : 3, 4, cylinder ? 6 : 0, 64,
                    mixed, false);
            fillsExactly(brush, wanted(brush));
        }
    }

    /** Written out again here, so that a preview using the wrong set of points cannot agree with itself. */
    private static long[] wanted(Brush brush) {
        boolean hollow = brush.shape().name().startsWith("HOLLOW");
        int x = brush.radiusX();
        int y = brush.radiusY();
        int z = brush.radiusZ();
        String kind = brush.shape().name().replace("HOLLOW_", "");
        return switch (kind) {
            case "SPHERE" -> brush.mixed() ? ShapeOffsets.mixedSphere(x, y, z, hollow) : ShapeOffsets.sphere(x, y, z, hollow);
            case "CYLINDER" -> brush.mixed() ? ShapeOffsets.mixedCylinder(x, z, brush.height(), hollow)
                    : ShapeOffsets.cylinder(x, z, brush.height(), hollow);
            default -> brush.mixed() ? ShapeOffsets.mixedPyramid(x, hollow) : ShapeOffsets.pyramid(x, hollow);
        };
    }

    private static void fillsExactly(Brush brush, long[] offsets) {
        GhostBlocks shape = GhostBlocks.shape(BrushPreview.offsets(brush), Blocks.STONE.defaultBlockState());

        Set<String> expected = new TreeSet<>();
        for (long offset : offsets) {
            expected.add(ShapeOffsets.x(offset) + " " + ShapeOffsets.y(offset) + " " + ShapeOffsets.z(offset));
        }
        Set<String> filled = new TreeSet<>();
        Box size = shape.size();
        for (int y = 0; y < size.sizeY(); y++) {
            for (int z = 0; z < size.sizeZ(); z++) {
                for (int x = 0; x < size.sizeX(); x++) {
                    if (shape.at(x, y, z).is(Blocks.STONE)) {
                        filled.add((x + shape.corner().getX()) + " " + (y + shape.corner().getY()) + " " + (z + shape.corner().getZ()));
                    }
                }
            }
        }
        assertEquals(expected, filled, brush.toString());
    }

    @Test
    void aMixIsShownAsItsMostCommonBlock() {
        assertEquals(Blocks.ANDESITE.defaultBlockState(), BrushPreview.mainBlock("30.0%stone,45.5%andesite,24.5%tuff"));
        assertEquals(Blocks.GLASS.defaultBlockState(), BrushPreview.mainBlock("glass"));
        assertEquals(Blocks.CALCITE.defaultBlockState(), BrushPreview.mainBlock("a block from a newer game"));
    }
}
