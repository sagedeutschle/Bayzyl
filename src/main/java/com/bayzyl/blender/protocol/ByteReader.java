package com.bayzyl.blender.protocol;

import java.nio.ByteBuffer;
import java.nio.charset.CharacterCodingException;
import java.nio.charset.StandardCharsets;

/** Reads untrusted bytes. Every failure is a {@link ProtocolException}. */
final class ByteReader {
    private final byte[] data;
    private int position;

    ByteReader(byte[] data) {
        this.data = data;
    }

    int remaining() {
        return data.length - position;
    }

    int uint8() {
        if (position >= data.length) {
            throw new ProtocolException("Message ended early.");
        }
        return data[position++] & 0xFF;
    }

    boolean bool() {
        int value = uint8();
        if (value > 1) {
            throw new ProtocolException("Expected yes or no, got " + value + ".");
        }
        return value == 1;
    }

    int int32() {
        return uint8() << 24 | uint8() << 16 | uint8() << 8 | uint8();
    }

    long int64() {
        return (long) int32() << 32 | int32() & 0xFFFF_FFFFL;
    }

    int varInt() {
        int value = 0;
        for (int shift = 0; shift < 35; shift += 7) {
            int next = uint8();
            value |= (next & 0x7F) << shift;
            if ((next & 0x80) == 0) {
                return value;
            }
        }
        throw new ProtocolException("Number is too long.");
    }

    int varInt(int minimum, int maximum) {
        int value = varInt();
        if (value < minimum || value > maximum) {
            throw new ProtocolException(value + " is outside " + minimum + " to " + maximum + ".");
        }
        return value;
    }

    /** A list length. Each entry takes at least one byte, so a count above what is left is a lie. */
    int count(int maximum) {
        int count = varInt(0, maximum);
        if (count > remaining()) {
            throw new ProtocolException("Message ended early.");
        }
        return count;
    }

    <E extends Enum<E>> E choice(E[] values) {
        return values[varInt(0, values.length - 1)];
    }

    String text(int maximumBytes) {
        int length = varInt(0, maximumBytes);
        if (length > remaining()) {
            throw new ProtocolException("Message ended early.");
        }
        try {
            String value = StandardCharsets.UTF_8.newDecoder().decode(ByteBuffer.wrap(data, position, length)).toString();
            position += length;
            return value;
        } catch (CharacterCodingException ex) {
            throw new ProtocolException("Text is not valid UTF-8.", ex);
        }
    }

    byte[] rest() {
        byte[] rest = new byte[remaining()];
        System.arraycopy(data, position, rest, 0, rest.length);
        position = data.length;
        return rest;
    }

    /** Leaves out whatever another version has added. */
    void skipRest() {
        position = data.length;
    }

    void end() {
        if (remaining() != 0) {
            throw new ProtocolException(remaining() + " unexpected bytes after the message.");
        }
    }
}
