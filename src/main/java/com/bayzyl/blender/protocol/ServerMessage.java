package com.bayzyl.blender.protocol;

import java.util.ArrayList;
import java.util.List;

/** What the server tells the mod: who it is, what the player holds, and how an edit went. */
public sealed interface ServerMessage {
    int MAX_TEXT_BYTES = 1_024;
    int MAX_LIST = 1_000;

    int type();

    void writeBody(MessageWriter out);

    default byte[] encode() {
        ByteWriter writer = new ByteWriter();
        writer.varInt(type());
        writeBody(new MessageWriter(writer));
        return writer.toByteArray();
    }

    static ServerMessage decode(byte[] data) {
        ByteReader in = new ByteReader(data);
        try {
            ServerMessage message = switch (in.varInt()) {
                case Welcome.TYPE -> new Welcome(in.varInt(), in.text(MAX_TEXT_BYTES), in.int64(), in.int64(), in.varInt(), in.bool());
                case Refused.TYPE -> Refused.read(in);
                case SelectionState.TYPE -> new SelectionState(in.int64(), in.bool(), in.bool(), in.int32(), in.int32(),
                        in.int32(), in.int32(), in.int32(), in.int32(), in.int32());
                case ClipboardState.TYPE -> new ClipboardState(in.int64(), in.bool(), in.varInt(), in.varInt(), in.varInt(),
                        in.int32(), in.int32(), in.int32(), in.bool());
                case ClipboardVolume.TYPE -> new ClipboardVolume(in.int64(),
                        VolumeCodec.decode(in.rest(), BlenderProtocol.MAX_VOLUME_CELLS));
                case BrushBar.TYPE -> BrushBar.read(in);
                case EditProgress.TYPE -> new EditProgress(in.varInt(), in.int64(), in.int64());
                case EditResult.TYPE -> new EditResult(in.varInt(), in.choice(EditResult.Status.values()), in.int64(),
                        in.text(MAX_TEXT_BYTES));
                case Library.TYPE -> Library.read(in);
                default -> throw new ProtocolException("Unknown message.");
            };
            in.end();
            return message;
        } catch (IllegalArgumentException ex) {
            throw new ProtocolException("Message holds impossible values: " + ex.getMessage(), ex);
        }
    }

    /** The server accepts the mod, with the limits that apply to this player. */
    record Welcome(int protocol, String pluginVersion, long maxEditBlocks, long confirmAboveBlocks, int maxCopies,
                   boolean mayEdit) implements ServerMessage {
        static final int TYPE = 0;

        @Override
        public int type() {
            return TYPE;
        }

        @Override
        public void writeBody(MessageWriter out) {
            out.varInt(protocol);
            out.text(pluginVersion);
            out.int64(maxEditBlocks);
            out.int64(confirmAboveBlocks);
            out.varInt(maxCopies);
            out.bool(mayEdit);
        }
    }

    record Refused(Reason reason, String message) implements ServerMessage {
        static final int TYPE = 1;

        public enum Reason {
            OLD_MOD,
            OLD_PLUGIN,
            NO_PERMISSION,
            /** The plugin does not know this mod, usually because it was restarted. Saying hello again helps. */
            NOT_GREETED
        }

        @Override
        public int type() {
            return TYPE;
        }

        @Override
        public void writeBody(MessageWriter out) {
            out.choice(reason);
            out.text(message);
        }

        /** A newer plugin may have reasons this mod does not know. The text still explains itself. */
        private static Refused read(ByteReader in) {
            int reason = in.varInt();
            return new Refused(reason >= 0 && reason < Reason.values().length ? Reason.values()[reason] : Reason.OLD_MOD,
                    in.text(MAX_TEXT_BYTES));
        }
    }

    /** The two corners as the player set them. A corner that is not set has no meaningful position. */
    record SelectionState(long revision, boolean first, boolean second, int x1, int y1, int z1, int x2, int y2, int z2,
                          int color) implements ServerMessage {
        static final int TYPE = 2;

        public boolean complete() {
            return first && second;
        }

        @Override
        public int type() {
            return TYPE;
        }

        @Override
        public void writeBody(MessageWriter out) {
            out.int64(revision);
            out.bool(first);
            out.bool(second);
            for (int value : new int[]{x1, y1, z1, x2, y2, z2, color}) {
                out.int32(value);
            }
        }
    }

    /**
     * The clipboard's size and where it sits relative to the block a paste aims at. {@code sendable} says whether
     * its blocks can be requested.
     */
    record ClipboardState(long revision, boolean present, int sizeX, int sizeY, int sizeZ, int offsetX, int offsetY,
                          int offsetZ, boolean sendable) implements ServerMessage {
        static final int TYPE = 3;

        /** The same clipboard, without the offer to send its blocks. */
        public ClipboardState notSendable() {
            return new ClipboardState(revision, present, sizeX, sizeY, sizeZ, offsetX, offsetY, offsetZ, false);
        }

        @Override
        public int type() {
            return TYPE;
        }

        @Override
        public void writeBody(MessageWriter out) {
            out.int64(revision);
            out.bool(present);
            out.varInt(sizeX);
            out.varInt(sizeY);
            out.varInt(sizeZ);
            out.int32(offsetX);
            out.int32(offsetY);
            out.int32(offsetZ);
            out.bool(sendable);
        }
    }

    record ClipboardVolume(long revision, BlockVolume volume) implements ServerMessage {
        static final int TYPE = 4;

        @Override
        public int type() {
            return TYPE;
        }

        @Override
        public void writeBody(MessageWriter out) {
            out.int64(revision);
            out.bytes(VolumeCodec.encode(volume));
        }
    }

    enum BrushShape {
        /** Nothing the mod can draw exactly. A radius above zero is a rough reach. */
        OTHER,
        /** Every block within the radius, measured from block to block. */
        BALL,
        SPHERE,
        HOLLOW_SPHERE,
        CYLINDER,
        HOLLOW_CYLINDER,
        PYRAMID,
        HOLLOW_PYRAMID,
        /** Works on every column within a circle. */
        DISC,
        CLIPBOARD,
        WAND
    }

    enum BrushAim {
        TARGET_BLOCK,
        /** The block clicked, or else the first that is not air. Water and grass stop it too. */
        FIRST_NOT_AIR,
        /** The empty block in front of the face being looked at. */
        AGAINST_FACE,
        FEET,
        EYES,
        SELECTION_CENTER
    }

    /**
     * A brush on the hotbar.
     *
     * @param mixed  whether the plugin builds it from the points it uses for mixes and masks, which differ a little
     * @param masked whether some of its blocks may stay as they are
     */
    record Brush(int slot, String name, String material, BrushShape shape, BrushAim aim, int radiusX, int radiusY,
                 int radiusZ, int height, int reach, boolean mixed, boolean masked) {
    }

    /** The brushes on the player's hotbar. Slots without a brush are left out. */
    record BrushBar(List<Brush> brushes) implements ServerMessage {
        static final int TYPE = 5;

        public BrushBar {
            brushes = List.copyOf(brushes);
        }

        @Override
        public int type() {
            return TYPE;
        }

        @Override
        public void writeBody(MessageWriter out) {
            out.varInt(brushes.size());
            for (Brush brush : brushes) {
                out.varInt(brush.slot());
                out.text(brush.name());
                out.text(brush.material());
                out.choice(brush.shape());
                out.choice(brush.aim());
                out.varInt(brush.radiusX());
                out.varInt(brush.radiusY());
                out.varInt(brush.radiusZ());
                out.varInt(brush.height());
                out.varInt(brush.reach());
                out.bool(brush.mixed());
                out.bool(brush.masked());
            }
        }

        private static BrushBar read(ByteReader in) {
            int count = in.count(9);
            List<Brush> brushes = new ArrayList<>(count);
            for (int i = 0; i < count; i++) {
                brushes.add(new Brush(in.varInt(0, 8), in.text(MAX_TEXT_BYTES), in.text(MAX_TEXT_BYTES),
                        in.choice(BrushShape.values()), in.choice(BrushAim.values()), in.varInt(0, 1_000),
                        in.varInt(0, 1_000), in.varInt(0, 1_000), in.varInt(0, 10_000), in.varInt(0, 1_000),
                        in.bool(), in.bool()));
            }
            return new BrushBar(brushes);
        }
    }

    record EditProgress(int edit, long done, long total) implements ServerMessage {
        static final int TYPE = 6;

        @Override
        public int type() {
            return TYPE;
        }

        @Override
        public void writeBody(MessageWriter out) {
            out.varInt(edit);
            out.int64(done);
            out.int64(total);
        }
    }

    record EditResult(int edit, Status status, long changed, String message) implements ServerMessage {
        static final int TYPE = 7;

        public enum Status {
            STARTED,
            DONE,
            /** Finished early. What was written can be undone. */
            STOPPED,
            /** Large enough that the player must place it a second time. */
            NEEDS_CONFIRMATION,
            REFUSED
        }

        @Override
        public int type() {
            return TYPE;
        }

        @Override
        public void writeBody(MessageWriter out) {
            out.varInt(edit);
            out.choice(status);
            out.int64(changed);
            out.text(message);
        }
    }

    record Kit(String name, String theme, String note, String icon, int items) {
    }

    record Profile(String name, String detail) {
    }

    /** Names the panels list. Loading one still runs the ordinary command. */
    record Library(List<Kit> kits, List<Profile> profiles, List<String> brushes) implements ServerMessage {
        static final int TYPE = 8;

        public Library {
            kits = List.copyOf(kits);
            profiles = List.copyOf(profiles);
            brushes = List.copyOf(brushes);
        }

        @Override
        public int type() {
            return TYPE;
        }

        @Override
        public void writeBody(MessageWriter out) {
            out.varInt(kits.size());
            for (Kit kit : kits) {
                out.text(kit.name());
                out.text(kit.theme());
                out.text(kit.note());
                out.text(kit.icon());
                out.varInt(kit.items());
            }
            out.varInt(profiles.size());
            for (Profile profile : profiles) {
                out.text(profile.name());
                out.text(profile.detail());
            }
            out.varInt(brushes.size());
            brushes.forEach(out::text);
        }

        private static Library read(ByteReader in) {
            List<Kit> kits = new ArrayList<>();
            for (int left = in.count(MAX_LIST); left > 0; left--) {
                kits.add(new Kit(in.text(MAX_TEXT_BYTES), in.text(MAX_TEXT_BYTES), in.text(MAX_TEXT_BYTES),
                        in.text(MAX_TEXT_BYTES), in.varInt()));
            }
            List<Profile> profiles = new ArrayList<>();
            for (int left = in.count(MAX_LIST); left > 0; left--) {
                profiles.add(new Profile(in.text(MAX_TEXT_BYTES), in.text(MAX_TEXT_BYTES)));
            }
            List<String> brushes = new ArrayList<>();
            for (int left = in.count(MAX_LIST); left > 0; left--) {
                brushes.add(in.text(MAX_TEXT_BYTES));
            }
            return new Library(kits, profiles, brushes);
        }
    }
}
