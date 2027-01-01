package com.bayzyl.blender.server;

import com.bayzyl.BlockDistribution;
import com.bayzyl.BlockMask;
import com.bayzyl.EraserSettings;
import com.bayzyl.PaintBrushSettings;
import com.bayzyl.PatternBrushMode;
import com.bayzyl.PatternBrushSettings;
import com.bayzyl.ShapeAnchorMode;
import com.bayzyl.ShapeBrushSettings;
import com.bayzyl.ShapeBrushType;
import com.bayzyl.TerrainBrushSettings;
import com.bayzyl.TerrainBrushType;
import com.bayzyl.blender.protocol.ServerMessage.Brush;
import com.bayzyl.blender.protocol.ServerMessage.BrushAim;
import com.bayzyl.blender.protocol.ServerMessage.BrushShape;
import org.bukkit.Material;
import org.junit.jupiter.api.Test;

import java.util.List;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

final class HotbarBrushesTest {
    private static ShapeBrushSettings shape(ShapeBrushType type, ShapeAnchorMode anchor) {
        BlockDistribution stone = mock(BlockDistribution.class);
        when(stone.toString()).thenReturn("stone");
        when(stone.isSingleMaterial()).thenReturn(true);
        return new ShapeBrushSettings(type, stone, 6, 4, 5, 9, 7, anchor, null, false);
    }

    @Test
    void shapeBrushesKeepTheirRadiiHeightAndAim() {
        assertEquals(new Brush(2, "Hollow Sphere", "stone", BrushShape.HOLLOW_SPHERE, BrushAim.TARGET_BLOCK, 6, 4, 5, 0, 64, false, false),
                HotbarBrushes.shape(2, shape(ShapeBrushType.HSPHERE, ShapeAnchorMode.TARGET)));
        assertEquals(new Brush(0, "Cylinder", "stone", BrushShape.CYLINDER, BrushAim.FEET, 6, 0, 5, 9, 64, false, false),
                HotbarBrushes.shape(0, shape(ShapeBrushType.CYL, ShapeAnchorMode.PLAYER)));
        assertEquals(new Brush(8, "Pyramid", "stone", BrushShape.PYRAMID, BrushAim.SELECTION_CENTER, 7, 7, 7, 0, 64, false, false),
                HotbarBrushes.shape(8, shape(ShapeBrushType.PYRAMID, ShapeAnchorMode.SELECTION_CENTER)));
        for (ShapeBrushType type : ShapeBrushType.values()) {
            HotbarBrushes.shape(0, shape(type, ShapeAnchorMode.EYES));
        }
    }

    /** The plugin builds these from other points, so the mod has to know. */
    @Test
    void mixesAndMasksAreAnnounced() {
        BlockDistribution mix = mock(BlockDistribution.class);
        when(mix.toString()).thenReturn("50.0%stone,50.0%andesite");
        Brush mixed = HotbarBrushes.shape(0, new ShapeBrushSettings(ShapeBrushType.PYRAMID, mix, 0, 0, 0, 0, 5,
                ShapeAnchorMode.TARGET, BlockMask.parse(null), false));
        assertTrue(mixed.mixed());
        assertFalse(mixed.masked());
        BlockDistribution stone = mock(BlockDistribution.class);
        when(stone.isSingleMaterial()).thenReturn(true);
        Brush masked = HotbarBrushes.shape(0, new ShapeBrushSettings(ShapeBrushType.PYRAMID, stone, 0, 0, 0, 0, 5,
                ShapeAnchorMode.TARGET, BlockMask.parse("air"), false));
        assertTrue(masked.mixed());
        assertTrue(masked.masked());
    }

    @Test
    void someBrushesWorkInABallAndOthersOnColumns() {
        Brush eraser = HotbarBrushes.eraser(1, new EraserSettings(5, null, false, false, false, false));
        assertEquals(BrushShape.BALL, eraser.shape());
        assertEquals(BrushAim.FIRST_NOT_AIR, eraser.aim());
        assertEquals(5, eraser.radiusX());
        Brush raise = HotbarBrushes.terrain(1, new TerrainBrushSettings(TerrainBrushType.RAISE, 8, 2, false));
        assertEquals("Raise", raise.name());
        assertEquals(BrushShape.DISC, raise.shape());
        assertEquals(BrushShape.BALL,
                HotbarBrushes.terrain(1, new TerrainBrushSettings(TerrainBrushType.SMOOTH, 8, 2, false)).shape());
    }

    @Test
    void surfaceBrushesAreFlat() {
        Brush paint = HotbarBrushes.paint(3, new PaintBrushSettings(Material.OAK_LEAVES, 5, 0.3, BlockMask.parse(null)));
        assertEquals(BrushShape.DISC, paint.shape());
        assertEquals("oak_leaves", paint.material());
        assertEquals(BrushShape.DISC, HotbarBrushes.pattern(3, pattern(PatternBrushMode.SURFACE)).shape());
        assertEquals(BrushShape.BALL, HotbarBrushes.pattern(3, pattern(PatternBrushMode.SPATTER)).shape());
    }

    private static PatternBrushSettings pattern(PatternBrushMode mode) {
        return new PatternBrushSettings(mode, null, Material.STONE, List.of(Material.STONE), 4, 0.5, null);
    }
}
