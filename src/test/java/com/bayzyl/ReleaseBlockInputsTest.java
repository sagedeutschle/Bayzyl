package com.bayzyl;

import com.bayzyl.generation.GeneratorCommandParser;
import org.bukkit.Material;
import org.bukkit.TreeType;
import org.junit.jupiter.api.Test;

import java.util.List;

import static org.junit.jupiter.api.Assertions.*;

class ReleaseBlockInputsTest {
    @Test void wildernessBlocksRoundTripThroughDistributionsAndMasks() {
        for (Material block : List.of(Material.POPLAR_SHELF, Material.RED_POPLAR_LEAVES,
                Material.SHELF_MUSHROOM, Material.STRAW_BED, Material.RED_SHRUB,
                Material.BLUE_WOOL_STAIRS, Material.PURPLE_CONCRETE_SLAB)) {
            String id = "minecraft:" + block.name().toLowerCase(java.util.Locale.ROOT);
            assertSame(block, EditUtil.parseBlock(id));
            assertSame(block, BlockDistribution.parse(id).getSoleMaterial());
            assertTrue(BlockMask.parse(id).matches(block));
        }
        assertNull(EditUtil.parseBlock("legacy_stone"));
    }

    @Test void distributionSuggestionsKeepWeightsAndEarlierBlocks() {
        assertTrue(SuggestionUtil.blockSuggestions("stone,25%minecraft:poplar_p")
                .contains("stone,25%minecraft:poplar_planks"));
        assertTrue(SuggestionUtil.maskSuggestions("mask:red_shrub,minecraft:blue_wool_s")
                .contains("mask:red_shrub,minecraft:blue_wool_stairs"));
        assertTrue(SuggestionUtil.blockSuggestions("palette:poplar_log,red_sh")
                .contains("palette:poplar_log,red_shrub"));
    }

    @Test void optionalBrushMaskCanUseANamespacedBlock() {
        var brush = ShapeCommandParser.parseBrush(new String[]{"sphere", "minecraft:poplar_planks", "2",
                "minecraft:red_poplar_leaves"});
        assertTrue(brush.mask().matches(Material.RED_POPLAR_LEAVES));
        assertFalse(brush.mask().matches(Material.POPLAR_LOG));
    }

    @Test void forestAcceptsThePoplarsItOffersAndPreservesTheSpruceAlias() {
        for (TreeType tree : List.of(TreeType.RED_POPLAR, TreeType.ORANGE_POPLAR, TreeType.YELLOW_POPLAR)) {
            assertEquals(tree, GeneratorCommandParser.parseForest(new String[]{"2", tree.name(), "1"}).treeType());
        }
        assertEquals(TreeType.REDWOOD, GeneratorCommandParser.parseForest(new String[]{"2", "spruce", "1"}).treeType());
    }
}
