package com.bayzyl.blender.protocol;

/** The part of the byte writer a message needs to describe itself. */
public final class MessageWriter {
    private final ByteWriter out;

    MessageWriter(ByteWriter out) {
        this.out = out;
    }

    void bool(boolean value) {
        out.bool(value);
    }

    void int32(int value) {
        out.int32(value);
    }

    void int64(long value) {
        out.int64(value);
    }

    void varInt(int value) {
        out.varInt(value);
    }

    void text(String value) {
        out.text(value);
    }

    void choice(Enum<?> value) {
        out.varInt(value.ordinal());
    }

    void bytes(byte[] value) {
        out.bytes(value);
    }
}
