package com.bayzyl.blender.protocol;

import java.io.ByteArrayOutputStream;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.List;

/**
 * Cuts messages into pieces small enough to send, and puts them back together. A long transfer can be marked as
 * bulk, so short messages may pass between its frames instead of waiting for it.
 */
public final class Frames {
    private static final int FIRST = 1;
    private static final int LAST = 2;
    private static final int BULK = 4;
    private static final int PAYLOAD = BlenderProtocol.MAX_FRAME_BYTES - 1;

    private Frames() {
    }

    public static List<byte[]> split(byte[] message) {
        return split(message, false);
    }

    public static List<byte[]> split(byte[] message, boolean bulk) {
        List<byte[]> frames = new ArrayList<>(message.length / PAYLOAD + 1);
        int start = 0;
        do {
            int end = Math.min(message.length, start + PAYLOAD);
            byte[] frame = new byte[end - start + 1];
            frame[0] = (byte) ((start == 0 ? FIRST : 0) | (end == message.length ? LAST : 0) | (bulk ? BULK : 0));
            System.arraycopy(message, start, frame, 1, end - start);
            frames.add(frame);
            start = end;
        } while (start < message.length);
        return frames;
    }

    /**
     * Collects the frames of one sender. After a refusal it is ready for the next message. A new message replaces an
     * unfinished one, because the sender may have thought better of it.
     */
    public static final class Joiner {
        private final int maximumBytes;
        private final ByteArrayOutputStream[] partial = new ByteArrayOutputStream[2];

        public Joiner(int maximumBytes) {
            this.maximumBytes = maximumBytes;
        }

        /** Returns the whole message once its last frame arrives, and null before that. */
        public byte[] accept(byte[] frame) {
            if (frame.length == 0 || (frame[0] & ~(FIRST | LAST | BULK)) != 0) {
                throw new ProtocolException("Frame has no valid header.");
            }
            boolean first = (frame[0] & FIRST) != 0;
            boolean last = (frame[0] & LAST) != 0;
            int lane = (frame[0] & BULK) != 0 ? 1 : 0;
            ByteArrayOutputStream collected = first ? null : partial[lane];
            partial[lane] = null;
            if (!first && collected == null) {
                throw new ProtocolException("A message continued without starting.");
            }
            if ((collected == null ? 0 : collected.size()) + frame.length - 1 > maximumBytes) {
                throw new ProtocolException("Message is larger than " + maximumBytes + " bytes.");
            }
            if (first && last) {
                return Arrays.copyOfRange(frame, 1, frame.length);
            }
            if (first) {
                collected = new ByteArrayOutputStream(frame.length * 2);
            }
            collected.write(frame, 1, frame.length - 1);
            if (last) {
                return collected.toByteArray();
            }
            partial[lane] = collected;
            return null;
        }
    }
}
