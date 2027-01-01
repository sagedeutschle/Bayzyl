package com.bayzyl.blender.client.link;

import com.bayzyl.blender.geometry.Box;
import com.bayzyl.blender.geometry.Placement;
import com.bayzyl.blender.protocol.BlenderProtocol;
import com.bayzyl.blender.protocol.BlockVolume;
import com.bayzyl.blender.protocol.ClientMessage;
import com.bayzyl.blender.protocol.Frames;
import com.bayzyl.blender.protocol.ProtocolException;
import com.bayzyl.blender.protocol.ServerMessage;

import java.util.List;
import java.util.function.Consumer;
import java.util.function.LongSupplier;

/**
 * One visit to a server: whether its Bayzyl answered, what it says the player holds, and the edit it is working on.
 * The server is always right. This only remembers the last thing it said.
 */
public final class ServerSession {
    private static final ServerMessage.SelectionState NO_SELECTION =
            new ServerMessage.SelectionState(-1, false, false, 0, 0, 0, 0, 0, 0, 0x78FFA5);
    private static final ServerMessage.ClipboardState NO_CLIPBOARD =
            new ServerMessage.ClipboardState(-1, false, 0, 0, 0, 0, 0, 0, false);
    private static final ServerMessage.Library NO_LIBRARY = new ServerMessage.Library(List.of(), List.of(), List.of());
    /** The server reports on a running edit five times a second, so this much silence means it lost track of it. */
    private static final long SILENCE_MILLIS = 15_000;

    public enum Status {
        /** The server has not said it speaks this protocol. */
        ABSENT,
        GREETING,
        READY,
        REFUSED
    }

    /** An edit the server is working on. */
    public record Running(int edit, long done, long total) {
        public double fraction() {
            return total <= 0 ? 0 : Math.min(1, (double) done / total);
        }
    }

    private final Consumer<byte[]> sender;
    private final String modVersion;
    private final LongSupplier clockMillis;
    private Frames.Joiner joiner;
    private Status status;
    private String refusal;
    private ServerMessage.Welcome welcome;
    private ServerMessage.SelectionState selection;
    private ServerMessage.ClipboardState clipboard;
    private BlockVolume clipboardBlocks;
    private long requestedClipboard;
    private List<ServerMessage.Brush> brushes;
    private ServerMessage.Library library;
    private Running running;
    private long runningHeardAt;
    private ServerMessage.EditResult lastResult;
    private int nextEdit = 1;

    public ServerSession(Consumer<byte[]> sender, String modVersion, LongSupplier clockMillis) {
        this.sender = sender;
        this.modVersion = modVersion;
        this.clockMillis = clockMillis;
        startOver();
    }

    /** The server listens on the channel. Safe to call as often as you like. */
    public void channelOpened() {
        if (status == Status.ABSENT) {
            greet();
        }
    }

    /** Greets a server that refused or never answered once more. The reason may be gone by now. */
    public void askAgain() {
        if (status == Status.REFUSED || status == Status.GREETING) {
            greet();
        }
    }

    private void greet() {
        status = Status.GREETING;
        send(new ClientMessage.Hello(BlenderProtocol.VERSION, modVersion));
    }

    /** Forgets the last server. Networks can hand a player to another one without ever closing the connection. */
    public void startOver() {
        joiner = new Frames.Joiner(BlenderProtocol.MAX_SERVER_MESSAGE_BYTES);
        status = Status.ABSENT;
        refusal = "";
        welcome = null;
        forgetState();
        lastResult = null;
    }

    private void forgetState() {
        selection = NO_SELECTION;
        clipboard = NO_CLIPBOARD;
        clipboardBlocks = null;
        requestedClipboard = -1;
        brushes = List.of();
        library = NO_LIBRARY;
        running = null;
    }

    public void receive(byte[] frame) {
        try {
            byte[] message = joiner.accept(frame);
            if (message != null) {
                handle(ServerMessage.decode(message));
            }
        } catch (ProtocolException broken) {
            // Nothing sensible can be done with a message that makes no sense, and the next one may be fine.
        }
    }

    private void handle(ServerMessage message) {
        switch (message) {
            case ServerMessage.Welcome accepted -> {
                welcome = accepted;
                status = Status.READY;
            }
            case ServerMessage.Refused refused -> {
                refusal = refused.message();
                forgetState();
                if (refused.reason() == ServerMessage.Refused.Reason.NOT_GREETED) {
                    greet();
                } else {
                    status = Status.REFUSED;
                }
            }
            case ServerMessage.SelectionState now -> selection = now;
            case ServerMessage.ClipboardState now -> {
                clipboard = now;
                clipboardBlocks = null;
            }
            case ServerMessage.ClipboardVolume blocks -> {
                if (blocks.revision() == clipboard.revision()) {
                    clipboardBlocks = blocks.volume();
                }
            }
            case ServerMessage.BrushBar bar -> brushes = bar.brushes();
            case ServerMessage.Library names -> library = names;
            case ServerMessage.EditProgress progress -> {
                if (running != null && running.edit() == progress.edit()) {
                    running = new Running(progress.edit(), progress.done(), progress.total());
                    runningHeardAt = clockMillis.getAsLong();
                }
            }
            case ServerMessage.EditResult result -> {
                lastResult = result;
                if (running != null && running.edit() == result.edit()
                        && result.status() != ServerMessage.EditResult.Status.STARTED) {
                    running = null;
                }
            }
        }
    }

    public Status status() {
        return status;
    }

    public boolean ready() {
        return status == Status.READY;
    }

    public String refusal() {
        return refusal;
    }

    public String pluginVersion() {
        return welcome == null ? "" : welcome.pluginVersion();
    }

    public boolean mayEdit() {
        return ready() && welcome.mayEdit();
    }

    public ServerMessage.SelectionState selection() {
        return selection;
    }

    /** The selection as a box, or null while either corner is missing. */
    public Box selectionBox() {
        return selection.complete() ? Box.between(selection.x1(), selection.y1(), selection.z1(), selection.x2(),
                selection.y2(), selection.z2()) : null;
    }

    public ServerMessage.ClipboardState clipboard() {
        return clipboard;
    }

    /** The clipboard's blocks, or null until they have been asked for and arrived. */
    public BlockVolume clipboardBlocks() {
        return clipboardBlocks;
    }

    /** Asks for the clipboard's blocks if they are not here yet. Safe to call every frame. */
    public void wantClipboardBlocks() {
        if (clipboard.present() && clipboard.sendable() && clipboardBlocks == null
                && requestedClipboard != clipboard.revision()) {
            requestedClipboard = clipboard.revision();
            say(new ClientMessage.RequestClipboard(clipboard.revision()));
        }
    }

    public List<ServerMessage.Brush> brushes() {
        return brushes;
    }

    /** The brush in a hotbar slot, or null. */
    public ServerMessage.Brush brush(int slot) {
        for (ServerMessage.Brush brush : brushes) {
            if (brush.slot() == slot) {
                return brush;
            }
        }
        return null;
    }

    public ServerMessage.Library library() {
        return library;
    }

    public void requestLibrary() {
        say(new ClientMessage.RequestLibrary());
    }

    public Running running() {
        return running;
    }

    /** Stops waiting for an edit the server has said nothing about for a long time. Returns true if there was one. */
    public boolean giveUpOnSilence() {
        if (running == null || clockMillis.getAsLong() - runningHeardAt < SILENCE_MILLIS) {
            return false;
        }
        running = null;
        return true;
    }

    public ServerMessage.EditResult lastResult() {
        return lastResult;
    }

    public void select(int x1, int y1, int z1, int x2, int y2, int z2) {
        say(new ClientMessage.SetSelection(x1, y1, z1, x2, y2, z2));
    }

    public void clearSelection() {
        say(new ClientMessage.ClearSelection());
    }

    /** Asks for a move or a copy. Returns the number its answers will carry, or -1 if there is no one to ask. */
    public int transform(Placement placement, boolean keepSource, int copies, boolean includeAir, boolean includeEntities,
                         boolean confirmed) {
        if (!ready()) {
            return -1;
        }
        int edit = nextEdit++;
        long total = placement.source().volume() * (copies + (keepSource ? 1 : 2));
        send(new ClientMessage.Transform(edit, placement, keepSource, copies, includeAir, includeEntities, confirmed));
        startWaiting(new Running(edit, 0, total));
        return edit;
    }

    /** @param revision the clipboard the player is looking at. The server refuses if it holds another one by now */
    public int paste(Placement placement, long revision, boolean includeAir, boolean includeEntities, boolean confirmed) {
        if (!ready()) {
            return -1;
        }
        int edit = nextEdit++;
        send(new ClientMessage.Paste(edit, revision, placement.destX(), placement.destY(), placement.destZ(),
                placement.quarterTurns(), placement.flipX(), placement.flipY(), placement.flipZ(), includeAir,
                includeEntities, confirmed));
        startWaiting(new Running(edit, 0, placement.source().volume() * 2));
        return edit;
    }

    private void startWaiting(Running edit) {
        running = edit;
        runningHeardAt = clockMillis.getAsLong();
    }

    public void cancelRunning() {
        if (running != null) {
            say(new ClientMessage.CancelEdit(running.edit()));
        }
    }

    private void say(ClientMessage message) {
        if (ready()) {
            send(message);
        }
    }

    private void send(ClientMessage message) {
        Frames.split(message.encode()).forEach(sender);
    }
}
