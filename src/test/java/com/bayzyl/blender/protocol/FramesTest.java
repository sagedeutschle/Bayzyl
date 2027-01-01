package com.bayzyl.blender.protocol;

import org.junit.jupiter.api.Test;

import java.util.List;
import java.util.Random;

import static org.junit.jupiter.api.Assertions.assertArrayEquals;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

final class FramesTest {
    private static byte[] bytes(int length) {
        byte[] data = new byte[length];
        new Random(length).nextBytes(data);
        return data;
    }

    private static byte[] join(Frames.Joiner joiner, List<byte[]> frames) {
        byte[] result = null;
        for (int i = 0; i < frames.size(); i++) {
            result = joiner.accept(frames.get(i));
            if (i < frames.size() - 1) {
                assertNull(result, "A message must not complete before its last frame");
            }
        }
        return result;
    }

    @Test
    void aLargeMessageSplitsIntoFramesServersAcceptAndRejoins() {
        byte[] message = bytes(100_000);

        List<byte[]> frames = Frames.split(message);

        assertTrue(frames.size() > 1);
        for (byte[] frame : frames) {
            assertTrue(frame.length <= BlenderProtocol.MAX_FRAME_BYTES, "frame of " + frame.length + " bytes");
        }
        assertArrayEquals(message, join(new Frames.Joiner(200_000), frames));
    }

    @Test
    void messagesAroundTheFrameBoundaryRejoinExactly() {
        int payload = BlenderProtocol.MAX_FRAME_BYTES - 1;
        for (int length : new int[]{0, 1, payload - 1, payload, payload + 1, payload * 2, payload * 2 + 1}) {
            byte[] message = bytes(length);
            assertArrayEquals(message, join(new Frames.Joiner(100_000), Frames.split(message)), "length " + length);
        }
    }

    @Test
    void oneJoinerHandlesManyMessagesInARow() {
        Frames.Joiner joiner = new Frames.Joiner(100_000);
        for (int length : new int[]{10, 70_000, 5}) {
            assertArrayEquals(bytes(length), join(joiner, Frames.split(bytes(length))));
        }
    }

    @Test
    void aMessageAboveTheLimitIsRefusedAndTheNextOneStillWorks() {
        Frames.Joiner joiner = new Frames.Joiner(40_000);
        List<byte[]> tooLarge = Frames.split(bytes(100_000));

        assertThrows(ProtocolException.class, () -> tooLarge.forEach(joiner::accept));

        assertArrayEquals(bytes(20), join(joiner, Frames.split(bytes(20))));
    }

    @Test
    void aContinuationWithoutAStartIsRefused() {
        List<byte[]> frames = Frames.split(bytes(100_000));
        assertThrows(ProtocolException.class, () -> new Frames.Joiner(200_000).accept(frames.get(1)));
    }

    /** Copying again while a large clipboard is on its way makes the plugin start over with the new one. */
    @Test
    void aNewMessageReplacesAnUnfinishedOne() {
        Frames.Joiner joiner = new Frames.Joiner(200_000);
        joiner.accept(Frames.split(bytes(100_000), true).getFirst());
        assertArrayEquals(bytes(70_000), join(joiner, Frames.split(bytes(70_000), true)));
    }

    @Test
    void emptyOrUnknownFramesAreRefused() {
        assertThrows(ProtocolException.class, () -> new Frames.Joiner(10).accept(new byte[0]));
        assertThrows(ProtocolException.class, () -> new Frames.Joiner(10).accept(new byte[]{(byte) 0x80}));
        assertEquals(1, Frames.split(new byte[0]).size());
    }

    @Test
    void shortMessagesPassBetweenTheFramesOfALongTransfer() {
        byte[] large = bytes(100_000);
        byte[] small = bytes(12);
        List<byte[]> transfer = Frames.split(large, true);
        Frames.Joiner joiner = new Frames.Joiner(200_000);

        assertNull(joiner.accept(transfer.get(0)));
        assertArrayEquals(small, joiner.accept(Frames.split(small).getFirst()));
        for (int i = 1; i < transfer.size() - 1; i++) {
            assertNull(joiner.accept(transfer.get(i)));
        }
        assertArrayEquals(large, joiner.accept(transfer.getLast()));
    }
}
