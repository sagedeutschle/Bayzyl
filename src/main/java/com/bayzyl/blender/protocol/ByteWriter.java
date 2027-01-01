package com.bayzyl.blender.protocol;

import java.io.ByteArrayOutputStream;
import java.nio.charset.StandardCharsets;

final class ByteWriter {
    private final ByteArrayOutputStream out = new ByteArrayOutputStream(64);

    void int8(int value) {
        out.write(value);
    }

    void bool(boolean value) {
        int8(value ? 1 : 0);
    }

    void int32(int value) {
        out.write(value >>> 24);
        out.write(value >>> 16);
        out.write(value >>> 8);
        out.write(value);
    }

    void int64(long value) {
        int32((int) (value >>> 32));
        int32((int) value);
    }

    /** One byte for small numbers, up to five for large ones. */
    void varInt(int value) {
        int rest = value;
        while ((rest & ~0x7F) != 0) {
            out.write((rest & 0x7F) | 0x80);
            rest >>>= 7;
        }
        out.write(rest);
    }

    void text(String value) {
        byte[] encoded = value.getBytes(StandardCharsets.UTF_8);
        varInt(encoded.length);
        bytes(encoded);
    }

    void bytes(byte[] value) {
        out.write(value, 0, value.length);
    }

    int size() {
        return out.size();
    }

    byte[] toByteArray() {
        return out.toByteArray();
    }
}
