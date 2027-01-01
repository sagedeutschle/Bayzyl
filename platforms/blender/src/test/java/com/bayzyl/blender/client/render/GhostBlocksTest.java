package com.bayzyl.blender.client.render;

import com.bayzyl.blender.protocol.BlockVolume;
import net.minecraft.SharedConstants;
import net.minecraft.server.Bootstrap;
import org.junit.jupiter.api.BeforeAll;
import org.junit.jupiter.api.Test;

import java.util.List;

import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

class GhostBlocksTest {
    @BeforeAll
    static void loadBlocks() {
        SharedConstants.tryDetectVersion();
        Bootstrap.bootStrap();
    }

    private static GhostBlocks row(List<String> palette, int... cells) {
        return GhostBlocks.of(new BlockVolume(cells.length, 1, 1, palette, cells));
    }

    @Test
    void theSameBuildIsRecognisedHoweverItWasRead() {
        GhostBlocks one = row(List.of("minecraft:air", "minecraft:stone", "minecraft:oak_stairs[facing=east]"), 1, 2, 0);
        GhostBlocks other = row(List.of("minecraft:oak_stairs[facing=east]", "minecraft:air", "minecraft:stone"), 2, 0, 1);
        assertTrue(one.sameAs(other));
        assertTrue(other.sameAs(one));
    }

    @Test
    void anyOtherBlockOrDirectionIsADifference() {
        List<String> palette = List.of("minecraft:air", "minecraft:stone", "minecraft:oak_stairs[facing=east]",
                "minecraft:oak_stairs[facing=west]");
        assertFalse(row(palette, 1, 2, 0).sameAs(row(palette, 1, 3, 0)));
        assertFalse(row(palette, 1, 2, 0).sameAs(row(palette, 1, 2, 1)));
        assertFalse(row(palette, 1, 2, 0).sameAs(row(palette, 1, 2)));
    }

    /** Flying off to place something unloads what is behind. The rest can still be compared. */
    @Test
    void whatWasNotLoadedIsNoDifferenceButTheRestStillCounts() {
        List<String> palette = List.of("minecraft:void_air", "minecraft:stone", "minecraft:gold_block");
        assertTrue(row(palette, 1, 2, 1).sameAs(row(palette, 1, 0, 1)));
        assertFalse(row(palette, 1, 2, 1).sameAs(row(palette, 1, 0, 2)));
    }
}
