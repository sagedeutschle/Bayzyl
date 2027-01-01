package com.bayzyl.blender.client.link;

import com.bayzyl.blender.geometry.Box;
import com.bayzyl.blender.geometry.Placement;
import com.bayzyl.blender.protocol.BlenderProtocol;
import com.bayzyl.blender.protocol.BlockVolume;
import com.bayzyl.blender.protocol.ClientMessage;
import com.bayzyl.blender.protocol.Frames;
import com.bayzyl.blender.protocol.ServerMessage;
import com.bayzyl.blender.protocol.ServerMessage.EditResult.Status;
import org.junit.jupiter.api.Test;

import java.util.ArrayList;
import java.util.List;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertTrue;

final class ServerSessionTest {
    private static final Box HUT = new Box(0, 64, 0, 3, 66, 3);

    private final List<ClientMessage> said = new ArrayList<>();
    private long now;
    private final ServerSession session = new ServerSession(frame -> {
        byte[] message = new Frames.Joiner(BlenderProtocol.MAX_CLIENT_MESSAGE_BYTES).accept(frame);
        said.add(ClientMessage.decode(message));
    }, "0.1.0", () -> now);

    private void hear(ServerMessage message) {
        Frames.split(message.encode()).forEach(session::receive);
    }

    private void welcome() {
        session.channelOpened();
        hear(new ServerMessage.Welcome(1, "0.3.0", 10_000_000, 200_000, 64, true));
    }

    @Test
    void itGreetsAServerThatListensAndWaitsForTheAnswer() {
        assertEquals(ServerSession.Status.ABSENT, session.status());
        session.channelOpened();
        assertEquals(List.of(new ClientMessage.Hello(BlenderProtocol.VERSION, "0.1.0")), said);
        assertEquals(ServerSession.Status.GREETING, session.status());
        session.channelOpened();
        assertEquals(1, said.size(), "the server may announce its channels more than once");
        hear(new ServerMessage.Welcome(1, "0.3.0", 10_000_000, 200_000, 64, true));
        assertEquals(ServerSession.Status.READY, session.status());
        assertTrue(session.mayEdit());
    }

    @Test
    void aRefusalKeepsItsReason() {
        session.channelOpened();
        hear(new ServerMessage.Refused(ServerMessage.Refused.Reason.OLD_MOD, "Update the mod."));
        assertEquals(ServerSession.Status.REFUSED, session.status());
        assertEquals("Update the mod.", session.refusal());
        assertEquals(-1, session.transform(Placement.shift(HUT, 1, 0, 0), false, 1, true, true, false));
        assertEquals(1, said.size(), "nothing is asked of a server that refused");
    }

    @Test
    void aServerThatRefusedCanBeAskedAgain() {
        session.askAgain();
        assertEquals(0, said.size(), "there is nobody to ask before the server has shown up");
        session.channelOpened();
        hear(new ServerMessage.Refused(ServerMessage.Refused.Reason.NO_PERMISSION, "You may not."));
        session.askAgain();
        assertEquals(2, said.size());
        assertEquals(ServerSession.Status.GREETING, session.status());
        session.askAgain();
        assertEquals(3, said.size(), "it may also not have heard the first time");
        hear(new ServerMessage.Welcome(1, "0.3.0", 10_000_000, 200_000, 64, true));
        session.askAgain();
        assertEquals(ServerSession.Status.READY, session.status());
        assertEquals(3, said.size(), "a working link is left alone");
    }

    /** The plugin may be reloaded while the player stays online. */
    @Test
    void aPluginThatForgotTheModIsGreetedAgain() {
        welcome();
        session.transform(Placement.shift(HUT, 1, 0, 0), false, 1, true, true, false);
        hear(new ServerMessage.Refused(ServerMessage.Refused.Reason.NOT_GREETED, "Bayzyl was restarted."));
        assertEquals(ServerSession.Status.GREETING, session.status());
        assertNull(session.running(), "the move is not coming back either");
        assertEquals(new ClientMessage.Hello(BlenderProtocol.VERSION, "0.1.0"), said.getLast());
    }

    @Test
    void anEditNobodyAnswersIsGivenUp() {
        welcome();
        int edit = session.transform(Placement.shift(HUT, 1, 0, 0), false, 1, true, true, false);
        now += 14_000;
        assertFalse(session.giveUpOnSilence());
        hear(new ServerMessage.EditProgress(edit, 10, 100));
        now += 14_000;
        assertFalse(session.giveUpOnSilence(), "it is still being worked on");
        now += 2_000;
        assertTrue(session.giveUpOnSilence());
        assertNull(session.running());
        assertFalse(session.giveUpOnSilence(), "that was the only one");
    }

    @Test
    void leavingAServerForgetsIt() {
        welcome();
        hear(new ServerMessage.SelectionState(1, true, true, 0, 64, 0, 3, 66, 3, 0));
        assertEquals(HUT, session.selectionBox());
        session.startOver();
        assertEquals(ServerSession.Status.ABSENT, session.status());
        assertNull(session.selectionBox());
        assertNull(session.running());
        session.channelOpened();
        assertEquals(2, said.size(), "the next server is greeted afresh");
    }

    @Test
    void halfASelectionIsNotABox() {
        welcome();
        hear(new ServerMessage.SelectionState(1, true, false, 5, 6, 7, 0, 0, 0, 0));
        assertNull(session.selectionBox());
        assertTrue(session.selection().first());
    }

    @Test
    void anEditIsFollowedFromStartToFinish() {
        welcome();
        int edit = session.transform(Placement.shift(HUT, 9, 0, 0), false, 1, true, true, false);
        hear(new ServerMessage.EditResult(edit, Status.STARTED, 0, "Working."));
        hear(new ServerMessage.EditProgress(edit, 25, 100));
        assertEquals(0.25, session.running().fraction(), 1e-9);
        hear(new ServerMessage.EditProgress(edit + 5, 90, 100));
        assertEquals(0.25, session.running().fraction(), 1e-9, "progress of some other edit is not ours");
        hear(new ServerMessage.EditResult(edit, Status.DONE, 40, "Moved."));
        assertNull(session.running());
        assertEquals("Moved.", session.lastResult().message());
    }

    @Test
    void cancellingNamesTheRunningEdit() {
        welcome();
        session.cancelRunning();
        assertEquals(1, said.size(), "nothing to cancel yet");
        int edit = session.transform(Placement.shift(HUT, 9, 0, 0), true, 3, true, true, false);
        session.cancelRunning();
        assertEquals(new ClientMessage.CancelEdit(edit), said.getLast());
    }

    @Test
    void theClipboardIsFetchedOncePerRevision() {
        welcome();
        hear(new ServerMessage.ClipboardState(7, true, 1, 1, 1, 0, 0, 0, true));
        assertNull(session.clipboardBlocks());
        session.wantClipboardBlocks();
        session.wantClipboardBlocks();
        assertEquals(List.of(new ClientMessage.RequestClipboard(7)), said.subList(1, said.size()));

        BlockVolume block = new BlockVolume(1, 1, 1, List.of("minecraft:stone"), new int[]{0});
        hear(new ServerMessage.ClipboardVolume(6, block));
        assertNull(session.clipboardBlocks(), "blocks of an older clipboard are ignored");
        hear(new ServerMessage.ClipboardVolume(7, block));
        assertNotNull(session.clipboardBlocks());

        hear(new ServerMessage.ClipboardState(8, true, 9, 9, 999, 0, 0, 0, false));
        assertNull(session.clipboardBlocks());
        session.wantClipboardBlocks();
        assertEquals(2, said.size(), "a clipboard too large to send is not asked for");
    }

    @Test
    void brushesAreFoundBySlot() {
        welcome();
        ServerMessage.Brush brush = new ServerMessage.Brush(4, "Sphere", "stone", ServerMessage.BrushShape.SPHERE,
                ServerMessage.BrushAim.TARGET_BLOCK, 3, 3, 3, 0, 64, false, false);
        hear(new ServerMessage.BrushBar(List.of(brush)));
        assertEquals(brush, session.brush(4));
        assertNull(session.brush(3));
    }

    @Test
    void nonsenseFromTheServerIsIgnored() {
        welcome();
        session.receive(new byte[]{3, 77, 1});
        session.receive(new byte[0]);
        assertEquals(ServerSession.Status.READY, session.status());
        assertFalse(session.brushes() == null);
    }
}
