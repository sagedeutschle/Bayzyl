package com.bayzyl.blender.protocol;

import com.bayzyl.blender.geometry.Box;
import com.bayzyl.blender.geometry.Placement;

/** What the mod may ask of the server. Each is an instruction; none carries blocks. */
public sealed interface ClientMessage {
    int MAX_VERSION_BYTES = 64;

    int type();

    void writeBody(MessageWriter out);

    default byte[] encode() {
        ByteWriter writer = new ByteWriter();
        writer.varInt(type());
        writeBody(new MessageWriter(writer));
        return writer.toByteArray();
    }

    static ClientMessage decode(byte[] data) {
        ByteReader in = new ByteReader(data);
        try {
            ClientMessage message = switch (in.varInt()) {
                case Hello.TYPE -> Hello.read(in);
                case SetSelection.TYPE -> new SetSelection(in.int32(), in.int32(), in.int32(), in.int32(), in.int32(), in.int32());
                case ClearSelection.TYPE -> new ClearSelection();
                case Transform.TYPE -> Transform.read(in);
                case Paste.TYPE -> Paste.read(in);
                case CancelEdit.TYPE -> new CancelEdit(in.varInt());
                case RequestClipboard.TYPE -> new RequestClipboard(in.int64());
                case RequestLibrary.TYPE -> new RequestLibrary();
                default -> throw new ProtocolException("Unknown message.");
            };
            in.end();
            return message;
        } catch (IllegalArgumentException ex) {
            throw new ProtocolException("Message holds impossible values: " + ex.getMessage(), ex);
        }
    }

    /** The first thing the mod says once it sees the server listening. */
    record Hello(int protocol, String modVersion) implements ClientMessage {
        static final int TYPE = 0;

        @Override
        public int type() {
            return TYPE;
        }

        @Override
        public void writeBody(MessageWriter out) {
            out.varInt(protocol);
            out.text(modVersion);
        }

        /** Other versions may greet with more or less, but always start with their number, so they can be answered. */
        private static Hello read(ByteReader in) {
            int protocol = in.varInt();
            if (protocol != BlenderProtocol.VERSION) {
                in.skipRest();
                return new Hello(protocol, "");
            }
            return new Hello(protocol, in.text(MAX_VERSION_BYTES));
        }
    }

    /** Moves both corners of the player's selection. The corners keep their order. */
    record SetSelection(int x1, int y1, int z1, int x2, int y2, int z2) implements ClientMessage {
        static final int TYPE = 1;

        @Override
        public int type() {
            return TYPE;
        }

        @Override
        public void writeBody(MessageWriter out) {
            for (int value : new int[]{x1, y1, z1, x2, y2, z2}) {
                out.int32(value);
            }
        }
    }

    record ClearSelection() implements ClientMessage {
        static final int TYPE = 2;

        @Override
        public int type() {
            return TYPE;
        }

        @Override
        public void writeBody(MessageWriter out) {
        }
    }

    /** Moves the selection, or copies it when {@code keepSource} is set. */
    record Transform(int edit, Placement placement, boolean keepSource, int copies, boolean includeAir,
                     boolean includeEntities, boolean confirmed) implements ClientMessage {
        static final int TYPE = 3;

        public Transform {
            if (copies < 1 || copies > BlenderProtocol.MAX_COPIES || copies > 1 && !keepSource) {
                throw new IllegalArgumentException("Cannot make " + copies + " copies.");
            }
        }

        @Override
        public int type() {
            return TYPE;
        }

        @Override
        public void writeBody(MessageWriter out) {
            Box source = placement.source();
            out.varInt(edit);
            for (int value : new int[]{source.minX(), source.minY(), source.minZ(), source.maxX(), source.maxY(),
                    source.maxZ(), placement.destX(), placement.destY(), placement.destZ()}) {
                out.int32(value);
            }
            out.varInt(placement.quarterTurns() | bit(placement.flipX(), 2) | bit(placement.flipY(), 3)
                    | bit(placement.flipZ(), 4));
            out.varInt(bit(keepSource, 0) | bit(includeAir, 1) | bit(includeEntities, 2) | bit(confirmed, 3));
            out.varInt(copies);
        }

        private static Transform read(ByteReader in) {
            int edit = in.varInt();
            Box source = new Box(in.int32(), in.int32(), in.int32(), in.int32(), in.int32(), in.int32());
            int x = in.int32();
            int y = in.int32();
            int z = in.int32();
            int orientation = in.varInt(0, 31);
            int options = in.varInt(0, 15);
            return new Transform(edit, new Placement(source, x, y, z, orientation & 3, has(orientation, 2),
                    has(orientation, 3), has(orientation, 4)), has(options, 0), in.varInt(), has(options, 1),
                    has(options, 2), has(options, 3));
        }
    }

    /** Places the clipboard with its lowest corner at the given block. */
    record Paste(int edit, long clipboardRevision, int x, int y, int z, int quarterTurns, boolean flipX, boolean flipY,
                 boolean flipZ, boolean includeAir, boolean includeEntities, boolean confirmed) implements ClientMessage {
        static final int TYPE = 4;

        @Override
        public int type() {
            return TYPE;
        }

        @Override
        public void writeBody(MessageWriter out) {
            out.varInt(edit);
            out.int64(clipboardRevision);
            out.int32(x);
            out.int32(y);
            out.int32(z);
            out.varInt(quarterTurns | bit(flipX, 2) | bit(flipY, 3) | bit(flipZ, 4));
            out.varInt(bit(includeAir, 0) | bit(includeEntities, 1) | bit(confirmed, 2));
        }

        private static Paste read(ByteReader in) {
            int edit = in.varInt();
            long revision = in.int64();
            int x = in.int32();
            int y = in.int32();
            int z = in.int32();
            int orientation = in.varInt(0, 31);
            int options = in.varInt(0, 7);
            return new Paste(edit, revision, x, y, z, orientation & 3, has(orientation, 2), has(orientation, 3),
                    has(orientation, 4), has(options, 0), has(options, 1), has(options, 2));
        }
    }

    record CancelEdit(int edit) implements ClientMessage {
        static final int TYPE = 5;

        @Override
        public int type() {
            return TYPE;
        }

        @Override
        public void writeBody(MessageWriter out) {
            out.varInt(edit);
        }
    }

    /** Asks for the blocks of a clipboard the server announced. */
    record RequestClipboard(long revision) implements ClientMessage {
        static final int TYPE = 6;

        @Override
        public int type() {
            return TYPE;
        }

        @Override
        public void writeBody(MessageWriter out) {
            out.int64(revision);
        }
    }

    /** Asks for the names of kits, profiles and saved brushes. */
    record RequestLibrary() implements ClientMessage {
        static final int TYPE = 7;

        @Override
        public int type() {
            return TYPE;
        }

        @Override
        public void writeBody(MessageWriter out) {
        }
    }

    private static int bit(boolean set, int position) {
        return set ? 1 << position : 0;
    }

    private static boolean has(int bits, int position) {
        return (bits & 1 << position) != 0;
    }
}
