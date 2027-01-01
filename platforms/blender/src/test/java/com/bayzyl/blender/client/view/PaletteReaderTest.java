package com.bayzyl.blender.client.view;

import com.bayzyl.blender.client.view.PaletteReader.Share;
import net.minecraft.SharedConstants;
import net.minecraft.server.Bootstrap;
import net.minecraft.world.level.block.Blocks;
import org.junit.jupiter.api.BeforeAll;
import org.junit.jupiter.api.Test;

import java.util.Collections;
import java.util.List;

import static org.junit.jupiter.api.Assertions.assertEquals;

class PaletteReaderTest {
    @BeforeAll
    static void loadBlocks() {
        SharedConstants.tryDetectVersion();
        Bootstrap.bootStrap();
    }

    @Test
    void aMixIsWrittenTheWayTheCommandsReadIt() {
        assertEquals("61%stone,39%andesite", PaletteReader.mix(List.of(new Share(Blocks.STONE, 61.2), new Share(Blocks.ANDESITE, 38.8))));
    }

    /** Bayzyl refuses a percentage on a single block, because a mix needs at least two. */
    @Test
    void oneBlockIsNotAMix() {
        assertEquals("stone", PaletteReader.mix(List.of(new Share(Blocks.STONE, 100))));
    }

    @Test
    void rareBlocksStillCount() {
        assertEquals("99%stone,1%gold_block", PaletteReader.mix(List.of(new Share(Blocks.STONE, 99.4), new Share(Blocks.GOLD_BLOCK, 0.1))));
        String most = PaletteReader.mix(Collections.nCopies(400, new Share(Blocks.STONE, 0.25)));
        assertEquals(8, most.split(",").length, "only the most common ones fit in a command");
    }
}
