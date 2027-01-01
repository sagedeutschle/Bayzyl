package com.bayzyl.blender.protocol;

import org.junit.jupiter.api.Test;

import java.util.ArrayList;
import java.util.Arrays;
import java.util.List;
import java.util.Random;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

final class VolumeCodecTest {
    @Test
    void aNoisyVolumeSurvivesTheTrip() {
        List<String> palette = new ArrayList<>();
        for (int i = 0; i < 300; i++) {
            palette.add("minecraft:block_" + i);
        }
        int[] cells = new int[17 * 9 * 23];
        Random random = new Random(3);
        for (int i = 0; i < cells.length; i++) {
            cells[i] = random.nextInt(palette.size());
        }
        BlockVolume volume = new BlockVolume(17, 9, 23, palette, cells);

        assertEquals(volume, VolumeCodec.decode(VolumeCodec.encode(volume), cells.length));
    }

    @Test
    void aBigSimpleBuildTravelsSmall() {
        int[] cells = new int[128 * 128 * 128];
        Arrays.fill(cells, cells.length / 2, cells.length, 1);
        BlockVolume volume = new BlockVolume(128, 128, 128, List.of("minecraft:air", "minecraft:stone"), cells);

        byte[] encoded = VolumeCodec.encode(volume);

        assertTrue(encoded.length < 4_096, "was " + encoded.length + " bytes");
        assertEquals(volume, VolumeCodec.decode(encoded, cells.length));
    }

    @Test
    void aVolumeAboveTheReadersLimitIsRefused() {
        BlockVolume volume = new BlockVolume(10, 10, 10, List.of("minecraft:air"), new int[1_000]);

        assertThrows(ProtocolException.class, () -> VolumeCodec.decode(VolumeCodec.encode(volume), 999));
    }

    /** The claimed size is checked before any memory is set aside for it. */
    @Test
    void aSmallMessageClaimingAHugeVolumeIsRefused() {
        ByteWriter writer = new ByteWriter();
        writer.varInt(Integer.MAX_VALUE);
        writer.varInt(Integer.MAX_VALUE);
        writer.varInt(Integer.MAX_VALUE);
        assertThrows(ProtocolException.class, () -> VolumeCodec.decode(writer.toByteArray(), 2_000_000));
    }

    @Test
    void cellsOutsideThePaletteAreRefused() {
        assertThrows(IllegalArgumentException.class,
                () -> new BlockVolume(1, 1, 1, List.of("minecraft:air"), new int[]{1}));
        assertThrows(IllegalArgumentException.class,
                () -> new BlockVolume(2, 1, 1, List.of("minecraft:air"), new int[]{0}));
    }

    @Test
    void damagedBytesOnlyEverFailAsAProtocolError() {
        byte[] good = VolumeCodec.encode(new BlockVolume(4, 4, 4, List.of("a", "b"), new int[64]));
        Random random = new Random(9);
        for (int round = 0; round < 5_000; round++) {
            byte[] bad = good.clone();
            bad[random.nextInt(bad.length)] ^= (byte) (1 << random.nextInt(8));
            try {
                VolumeCodec.decode(bad, 64);
            } catch (ProtocolException expected) {
                // The only acceptable failure.
            }
        }
    }
}
