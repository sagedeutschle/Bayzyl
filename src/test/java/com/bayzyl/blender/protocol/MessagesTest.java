package com.bayzyl.blender.protocol;

import com.bayzyl.blender.geometry.Box;
import com.bayzyl.blender.geometry.Placement;
import org.junit.jupiter.api.Test;

import java.util.Arrays;
import java.util.List;
import java.util.Random;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

final class MessagesTest {
    private static final Box CASTLE = new Box(-120, 64, 300, -73, 94, 351);
    private static final Placement TURNED = new Placement(CASTLE, -96, 70, 288, 3, true, false, true);

    static final List<ClientMessage> CLIENT = List.of(
            new ClientMessage.Hello(1, "0.1.0"),
            new ClientMessage.SetSelection(-120, 64, 300, -73, 94, 351),
            new ClientMessage.ClearSelection(),
            new ClientMessage.Transform(7, TURNED, true, 12, false, true, true),
            new ClientMessage.Paste(8, 41L, -5, 200, 9, 1, true, false, false, true, false, true),
            new ClientMessage.CancelEdit(7),
            new ClientMessage.RequestClipboard(41L),
            new ClientMessage.RequestLibrary());

    static final List<ServerMessage> SERVER = List.of(
            new ServerMessage.Welcome(1, "0.3.0-alpha.1", 10_000_000L, 200_000L, 64, true),
            new ServerMessage.Refused(ServerMessage.Refused.Reason.OLD_MOD, "Update BzlBlender."),
            new ServerMessage.SelectionState(3L, true, true, -120, 64, 300, -73, 94, 351, 0x78FFA5),
            new ServerMessage.SelectionState(4L, false, false, 0, 0, 0, 0, 0, 0, 0x78FFA5),
            new ServerMessage.ClipboardState(41L, true, 48, 31, 52, -3, 0, -9, true),
            new ServerMessage.ClipboardVolume(41L, new BlockVolume(2, 1, 2,
                    List.of("minecraft:air", "minecraft:oak_stairs[facing=north]"), new int[]{0, 1, 1, 0})),
            new ServerMessage.BrushBar(List.of(
                    new ServerMessage.Brush(2, "Hollow Sphere", "glass", ServerMessage.BrushShape.HOLLOW_SPHERE,
                            ServerMessage.BrushAim.TARGET_BLOCK, 9, 7, 9, 0, 120, true, false))),
            new ServerMessage.EditProgress(7, 500_000L, 1_500_000L),
            new ServerMessage.EditResult(7, ServerMessage.EditResult.Status.DONE, 77_376L, "Moved 77,376 blocks."),
            new ServerMessage.Library(
                    List.of(new ServerMessage.Kit("castle", "medieval", "walls first", "minecraft:stone_bricks", 24)),
                    List.of(new ServerMessage.Profile("night", "Toolbar and settings")),
                    List.of("fluffy-tree")));

    @Test
    void everyClientMessageSurvivesTheTrip() {
        for (ClientMessage message : CLIENT) {
            assertEquals(message, ClientMessage.decode(message.encode()));
        }
    }

    @Test
    void everyServerMessageSurvivesTheTrip() {
        for (ServerMessage message : SERVER) {
            assertEquals(message, ServerMessage.decode(message.encode()));
        }
    }

    @Test
    void movingAnyBuildIsATinyMessage() {
        assertTrue(CLIENT.get(3).encode().length < 100, "was " + CLIENT.get(3).encode().length + " bytes");
    }

    @Test
    void truncatedMessagesAreRefusedCleanly() {
        for (ClientMessage message : CLIENT) {
            byte[] whole = message.encode();
            for (int length = 0; length < whole.length; length++) {
                byte[] cut = Arrays.copyOf(whole, length);
                assertThrows(ProtocolException.class, () -> ClientMessage.decode(cut), message + " cut to " + cut.length);
            }
        }
        for (ServerMessage message : SERVER) {
            byte[] whole = message.encode();
            for (int length = 0; length < whole.length; length++) {
                byte[] cut = Arrays.copyOf(whole, length);
                assertThrows(ProtocolException.class, () -> ServerMessage.decode(cut), message + " cut to " + cut.length);
            }
        }
    }

    @Test
    void trailingBytesAreRefused() {
        for (ClientMessage message : CLIENT) {
            byte[] whole = message.encode();
            assertThrows(ProtocolException.class, () -> ClientMessage.decode(Arrays.copyOf(whole, whole.length + 1)));
        }
    }

    /** The two sides can only tell each other which one is outdated if that much is always readable. */
    @Test
    void anotherVersionsGreetingAndRefusalCanStillBeRead() {
        byte[] hello = new ClientMessage.Hello(BlenderProtocol.VERSION + 3, "9.0").encode();
        byte[] longer = Arrays.copyOf(hello, hello.length + 40);
        assertEquals(BlenderProtocol.VERSION + 3, ((ClientMessage.Hello) ClientMessage.decode(longer)).protocol());

        byte[] refusal = new ServerMessage.Refused(ServerMessage.Refused.Reason.OLD_MOD, "Too old.").encode();
        refusal[1] = 100;
        assertEquals("Too old.", ((ServerMessage.Refused) ServerMessage.decode(refusal)).message());
    }

    @Test
    void unknownTypesAreRefused() {
        assertThrows(ProtocolException.class, () -> ClientMessage.decode(new byte[]{99}));
        assertThrows(ProtocolException.class, () -> ServerMessage.decode(new byte[]{99}));
    }

    /** A hostile or broken client may send anything. It must only ever cost it the message. */
    @Test
    void randomBytesNeverCauseAnotherKindOfFailure() {
        Random random = new Random(26);
        for (int round = 0; round < 20_000; round++) {
            byte[] junk = new byte[random.nextInt(60)];
            random.nextBytes(junk);
            if (junk.length > 0) {
                junk[0] = (byte) random.nextInt(12);
            }
            try {
                ClientMessage.decode(junk);
            } catch (ProtocolException expected) {
                // The only acceptable failure.
            }
            try {
                ServerMessage.decode(junk);
            } catch (ProtocolException expected) {
                // The only acceptable failure.
            }
        }
    }

    @Test
    void aBoxThatIsInsideOutIsRefused() {
        ByteWriter writer = new ByteWriter();
        writer.varInt(ClientMessage.Transform.TYPE);
        writer.varInt(1);
        for (int corner : new int[]{10, 0, 0, 5, 1, 1, 0, 0, 0}) {
            writer.int32(corner);
        }
        writer.varInt(0);
        writer.varInt(0);
        writer.varInt(1);
        assertThrows(ProtocolException.class, () -> ClientMessage.decode(writer.toByteArray()));
    }
}
