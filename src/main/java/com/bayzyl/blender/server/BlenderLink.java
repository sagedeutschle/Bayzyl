package com.bayzyl.blender.server;

import com.bayzyl.BulkEdits;
import com.bayzyl.Clipboard;
import com.bayzyl.ClipboardManager;
import com.bayzyl.Selection;
import com.bayzyl.SelectionManager;
import com.bayzyl.blender.geometry.Box;
import com.bayzyl.blender.geometry.Placement;
import com.bayzyl.blender.protocol.BlenderProtocol;
import com.bayzyl.blender.protocol.BlockVolume;
import com.bayzyl.blender.protocol.ClientMessage;
import com.bayzyl.blender.protocol.Frames;
import com.bayzyl.blender.protocol.ProtocolException;
import com.bayzyl.blender.protocol.ServerMessage;
import com.bayzyl.blender.protocol.ServerMessage.EditResult.Status;
import com.bayzyl.security.CommandCapability;
import org.bukkit.Location;
import org.bukkit.World;
import org.bukkit.block.data.BlockData;
import org.bukkit.entity.Player;

import java.util.ArrayDeque;
import java.util.ArrayList;
import java.util.Collection;
import java.util.HashMap;
import java.util.IdentityHashMap;
import java.util.List;
import java.util.Map;
import java.util.Queue;
import java.util.UUID;
import java.util.function.LongSupplier;

/**
 * Talks to players who have the BzlBlender mod. Nothing is sent to anyone who has not said hello first.
 *
 * <p>The mod only ever asks. Every request is checked here against the player's permissions, the limits and what the
 * server itself holds, and every edit request gets an answer the mod can show. Runs on the server's main thread.
 */
public final class BlenderLink {
    private static final double MESSAGES_PER_SECOND = 40;
    private static final double MESSAGE_BURST = 120;
    private static final int EDGE_OF_THE_WORLD = 30_000_000;
    /** About a quarter of a megabyte per round, so a large clipboard does not crowd out the game. */
    private static final int BULK_FRAMES_PER_TICK = 8;
    private static final int ROUNDS_BETWEEN_PERMISSION_CHECKS = 10;
    /** Reading nine items costs more than comparing numbers, and brushes change rarely. */
    private static final int ROUNDS_BETWEEN_BRUSH_CHECKS = 3;
    /** Listing kits reads every one of them. */
    private static final long NANOS_BETWEEN_LIBRARIES = 500_000_000L;

    private final BlenderHost host;
    private final SelectionManager selections;
    private final ClipboardManager clipboards;
    private final BulkEdits edits;
    private final String pluginVersion;
    private final LongSupplier clock;
    private final Map<UUID, Session> sessions = new HashMap<>();
    private int round;

    BlenderLink(BlenderHost host, SelectionManager selections, ClipboardManager clipboards, BulkEdits edits,
                String pluginVersion, LongSupplier clock) {
        this.host = host;
        this.selections = selections;
        this.clipboards = clipboards;
        this.edits = edits;
        this.pluginVersion = pluginVersion;
        this.clock = clock;
    }

    void receive(Player player, byte[] frame) {
        Session session = sessions.computeIfAbsent(player.getUniqueId(), id -> new Session());
        if (!session.budget.spend()) {
            return;
        }
        ClientMessage message;
        try {
            byte[] whole = session.joiner.accept(frame);
            if (whole == null) {
                return;
            }
            message = ClientMessage.decode(whole);
        } catch (ProtocolException broken) {
            // A broken message costs the player that message. There is nobody to tell who could act on it.
            return;
        }
        try {
            handle(player, session, message);
        } catch (RuntimeException failure) {
            complain(player, session, failure);
            if (message instanceof ClientMessage.Transform transform) {
                answer(player, transform.edit(), Status.REFUSED, 0, "The server hit an error, so nothing was moved.");
            } else if (message instanceof ClientMessage.Paste paste) {
                answer(player, paste.edit(), Status.REFUSED, 0, "The server hit an error, so nothing was pasted.");
            }
        }
    }

    /** Reports a visit's first trouble only, not every round in which it is still there. */
    private void complain(Player player, Session session, RuntimeException failure) {
        if (!session.complained) {
            session.complained = true;
            host.report("BzlBlender could not serve " + player.getName(), failure);
        }
    }

    /** Sends each connected mod what has changed since the last round. */
    void tick(Collection<? extends Player> players) {
        round++;
        for (Player player : players) {
            Session session = sessions.get(player.getUniqueId());
            if (session == null || !session.ready) {
                continue;
            }
            try {
                update(player, session);
            } catch (RuntimeException failure) {
                // Whatever is wrong here must not keep the others waiting.
                complain(player, session, failure);
            }
        }
    }

    private void update(Player player, Session session) {
        if (round % ROUNDS_BETWEEN_PERMISSION_CHECKS == 0 && !checkPermission(player, session)) {
            return;
        }
        sendState(player, session);
        for (int i = 0; i < BULK_FRAMES_PER_TICK && !session.bulk.isEmpty(); i++) {
            host.send(player, session.bulk.remove());
        }
    }

    void forget(UUID playerId) {
        Session session = sessions.remove(playerId);
        if (session != null && session.ready) {
            host.showOverlay(playerId, false);
        }
    }

    private void handle(Player player, Session session, ClientMessage message) {
        if (message instanceof ClientMessage.Hello hello) {
            greet(player, session, hello);
            return;
        }
        if (!session.ready) {
            if (!session.refused) {
                send(player, new ServerMessage.Refused(ServerMessage.Refused.Reason.NOT_GREETED,
                        "Bayzyl was restarted. Try again in a moment."));
            }
            return;
        }
        if (!host.may(player, CommandCapability.USE)) {
            refuseForPermission(player, session);
            return;
        }
        switch (message) {
            case ClientMessage.SetSelection wanted -> setSelection(player, wanted);
            case ClientMessage.ClearSelection ignored -> selections.clear(player.getUniqueId());
            case ClientMessage.Transform transform -> transform(player, session, transform);
            case ClientMessage.Paste paste -> paste(player, session, paste);
            case ClientMessage.CancelEdit cancel -> {
                if (session.runningEdit == cancel.edit()) {
                    edits.stop(player.getUniqueId());
                }
            }
            case ClientMessage.RequestClipboard request -> sendClipboard(player, session, request);
            case ClientMessage.RequestLibrary ignored -> sendLibrary(player, session);
            case ClientMessage.Hello ignored -> throw new IllegalStateException("Handled above");
        }
    }

    private void greet(Player player, Session session, ClientMessage.Hello hello) {
        if (hello.protocol() < BlenderProtocol.VERSION) {
            refuse(player, session, ServerMessage.Refused.Reason.OLD_MOD,
                    "This server's Bayzyl needs a newer BzlBlender. Update the mod to use it here.");
            return;
        }
        if (hello.protocol() > BlenderProtocol.VERSION) {
            refuse(player, session, ServerMessage.Refused.Reason.OLD_PLUGIN,
                    "Your BzlBlender is newer than this server's Bayzyl. Ask for the plugin to be updated.");
            return;
        }
        if (!host.may(player, CommandCapability.USE)) {
            refuseForPermission(player, session);
            return;
        }
        session.reset();
        session.refused = false;
        session.ready = true;
        session.mayEdit = host.may(player, CommandCapability.EDIT);
        host.showOverlay(player.getUniqueId(), true);
        sendWelcome(player, session);
        sendState(player, session);
    }

    private boolean checkPermission(Player player, Session session) {
        if (!host.may(player, CommandCapability.USE)) {
            refuseForPermission(player, session);
            return false;
        }
        boolean mayEdit = host.may(player, CommandCapability.EDIT);
        if (mayEdit != session.mayEdit) {
            session.mayEdit = mayEdit;
            sendWelcome(player, session);
        }
        return true;
    }

    private void refuseForPermission(Player player, Session session) {
        refuse(player, session, ServerMessage.Refused.Reason.NO_PERMISSION,
                "You do not have permission to use Bayzyl on this server.");
    }

    private void refuse(Player player, Session session, ServerMessage.Refused.Reason reason, String message) {
        if (session.ready) {
            host.showOverlay(player.getUniqueId(), false);
        }
        session.reset();
        session.refused = true;
        send(player, new ServerMessage.Refused(reason, message));
    }

    private void sendLibrary(Player player, Session session) {
        long now = clock.getAsLong();
        if (session.library == null || now - session.library >= NANOS_BETWEEN_LIBRARIES) {
            session.library = now;
            send(player, host.library());
        }
    }

    private void sendWelcome(Player player, Session session) {
        send(player, new ServerMessage.Welcome(BlenderProtocol.VERSION, pluginVersion, BlenderProtocol.MAX_EDIT_BLOCKS,
                BlenderProtocol.CONFIRM_ABOVE_BLOCKS, BlenderProtocol.MAX_COPIES, session.mayEdit));
    }

    private void sendState(Player player, Session session) {
        ServerMessage.SelectionState selection = selectionState(player);
        if (!selection.equals(session.selection)) {
            session.selection = selection;
            send(player, selection);
        }
        UUID id = player.getUniqueId();
        long revision = clipboards.revision(id);
        if (session.clipboard == null || session.clipboard.revision() != revision) {
            session.clipboard = clipboardState(clipboards.get(id), revision);
            session.bulk.clear();
            send(player, session.clipboard);
        }
        if (session.brushes == null || round % ROUNDS_BETWEEN_BRUSH_CHECKS == 0) {
            List<ServerMessage.Brush> brushes = host.brushes(player);
            if (!brushes.equals(session.brushes)) {
                session.brushes = brushes;
                send(player, new ServerMessage.BrushBar(brushes));
            }
        }
    }

    private ServerMessage.SelectionState selectionState(Player player) {
        UUID id = player.getUniqueId();
        long revision = selections.revision(id);
        int color = host.outlineColor(player);
        Selection selection = selections.get(id);
        Location first = here(player, selection == null ? null : selection.getPos1());
        Location second = here(player, selection == null ? null : selection.getPos2());
        return new ServerMessage.SelectionState(revision, first != null, second != null,
                first == null ? 0 : first.getBlockX(), first == null ? 0 : first.getBlockY(), first == null ? 0 : first.getBlockZ(),
                second == null ? 0 : second.getBlockX(), second == null ? 0 : second.getBlockY(), second == null ? 0 : second.getBlockZ(),
                color);
    }

    /** A corner only means something to the mod in the world the player is looking at. */
    private static Location here(Player player, Location corner) {
        if (corner == null) {
            return null;
        }
        World world;
        try {
            world = corner.getWorld();
        } catch (IllegalArgumentException unloadedSince) {
            return null;
        }
        return player.getWorld().equals(world) ? corner : null;
    }

    private static ServerMessage.ClipboardState clipboardState(Clipboard clipboard, long revision) {
        if (clipboard == null) {
            return new ServerMessage.ClipboardState(revision, false, 0, 0, 0, 0, 0, 0, false);
        }
        long cells = (long) clipboard.getSizeX() * clipboard.getSizeY() * clipboard.getSizeZ();
        return new ServerMessage.ClipboardState(revision, true, clipboard.getSizeX(), clipboard.getSizeY(),
                clipboard.getSizeZ(), clipboard.getMinOffsetX(), clipboard.getMinOffsetY(), clipboard.getMinOffsetZ(),
                cells <= BlenderProtocol.MAX_VOLUME_CELLS);
    }

    private void setSelection(Player player, ClientMessage.SetSelection wanted) {
        for (int coordinate : new int[]{wanted.x1(), wanted.z1(), wanted.x2(), wanted.z2()}) {
            if (coordinate < -EDGE_OF_THE_WORLD || coordinate >= EDGE_OF_THE_WORLD) {
                return;
            }
        }
        World world = player.getWorld();
        int low = world.getMinHeight();
        int high = world.getMaxHeight() - 1;
        selections.setCuboid(player.getUniqueId(),
                new Location(world, wanted.x1(), Math.clamp(wanted.y1(), low, high), wanted.z1()),
                new Location(world, wanted.x2(), Math.clamp(wanted.y2(), low, high), wanted.z2()));
    }

    private void transform(Player player, Session session, ClientMessage.Transform wanted) {
        if (!mayStart(player, wanted.edit())) {
            return;
        }
        Selection selection = selections.get(player.getUniqueId());
        if (selection == null || !selection.isComplete() || here(player, selection.getPos1()) == null
                || !boxOf(selection).equals(wanted.placement().source())) {
            answer(player, wanted.edit(), Status.REFUSED, 0, "Your selection changed on the server. Try again.");
            return;
        }
        String description = (wanted.keepSource() ? "copy " : "move ") + wanted.placement().source().volume() + " (mod)";
        start(player, session, wanted.edit(), description, observer -> edits.move(player, player.getWorld(),
                wanted.placement(), wanted.keepSource(), wanted.copies(), wanted.includeAir(), wanted.includeEntities(),
                wanted.confirmed(), host.trusted(player), observer));
    }

    private void paste(Player player, Session session, ClientMessage.Paste wanted) {
        if (!mayStart(player, wanted.edit())) {
            return;
        }
        UUID id = player.getUniqueId();
        Clipboard clipboard = clipboards.get(id);
        if (clipboard == null || clipboards.revision(id) != wanted.clipboardRevision()) {
            answer(player, wanted.edit(), Status.REFUSED, 0, "Your clipboard changed on the server. Try again.");
            return;
        }
        Placement placement;
        try {
            placement = new Placement(new Box(0, 0, 0, clipboard.getSizeX() - 1, clipboard.getSizeY() - 1,
                    clipboard.getSizeZ() - 1), wanted.x(), wanted.y(), wanted.z(), wanted.quarterTurns(),
                    wanted.flipX(), wanted.flipY(), wanted.flipZ());
        } catch (IllegalArgumentException outOfRange) {
            answer(player, wanted.edit(), Status.REFUSED, 0, "That reaches past the edge of the world.");
            return;
        }
        start(player, session, wanted.edit(), "paste (mod)", observer -> edits.paste(player, player.getWorld(), clipboard,
                placement, wanted.includeAir(), wanted.includeEntities(), wanted.confirmed(), host.trusted(player), observer));
    }

    private boolean mayStart(Player player, int edit) {
        if (!host.may(player, CommandCapability.EDIT)) {
            answer(player, edit, Status.REFUSED, 0, "You do not have permission to edit here.");
            return false;
        }
        if (host.busy(player.getUniqueId()) || edits.isBusy(player.getUniqueId())) {
            answer(player, edit, Status.REFUSED, 0, "Wait for your current edit to finish.");
            return false;
        }
        return true;
    }

    private interface Starter {
        BulkEdits.Answer start(BulkEdits.Observer observer);
    }

    private void start(Player player, Session session, int edit, String description, Starter starter) {
        BulkEdits.Answer answer = starter.start(new BulkEdits.Observer() {
            @Override
            public void progress(long done, long total) {
                send(player, new ServerMessage.EditProgress(edit, done, total));
            }

            @Override
            public void finished(BulkEdits.End end, long changed, String message) {
                session.runningEdit = Session.NONE;
                if (session.ready) {
                    // The selection moves with the build. Told in the other order, the mod would show the old box again.
                    sendState(player, session);
                }
                answer(player, edit, switch (end) {
                    case DONE -> Status.DONE;
                    case STOPPED -> Status.STOPPED;
                    case REFUSED -> Status.REFUSED;
                }, changed, message);
            }
        });
        answer(player, edit, switch (answer.start()) {
            case STARTED -> Status.STARTED;
            case NEEDS_CONFIRMATION -> Status.NEEDS_CONFIRMATION;
            case REFUSED -> Status.REFUSED;
        }, 0, answer.message());
        if (answer.start() == BulkEdits.Start.STARTED) {
            session.runningEdit = edit;
            host.beforeEdit(player, description);
        }
    }

    private void sendClipboard(Player player, Session session, ClientMessage.RequestClipboard request) {
        UUID id = player.getUniqueId();
        Clipboard clipboard = clipboards.get(id);
        if (clipboard == null || clipboards.revision(id) != request.revision() || session.preparing == request.revision()
                || !clipboardState(clipboard, request.revision()).sendable()) {
            return;
        }
        session.preparing = request.revision();
        host.compute(() -> {
            byte[] message = new ServerMessage.ClipboardVolume(request.revision(), volumeOf(clipboard)).encode();
            return message.length > BlenderProtocol.MAX_VOLUME_BYTES ? null : Frames.split(message, true);
        }, frames -> {
            session.preparing = Session.NONE;
            if (!session.ready || clipboards.revision(id) != request.revision()) {
                return;
            }
            session.bulk.clear();
            if (frames != null) {
                session.bulk.addAll(frames);
            } else {
                // It turned out too large to send. The mod is still waiting and has to be told.
                session.clipboard = session.clipboard.notSendable();
                send(player, session.clipboard);
            }
        });
    }

    private static BlockVolume volumeOf(Clipboard clipboard) {
        int sizeX = clipboard.getSizeX();
        int sizeY = clipboard.getSizeY();
        int sizeZ = clipboard.getSizeZ();
        List<String> palette = new ArrayList<>(List.of("minecraft:air"));
        Map<String, Integer> byText = new HashMap<>(Map.of("minecraft:air", 0));
        Map<BlockData, Integer> byState = new HashMap<>();
        // Clipboards often share state objects, and comparing those is quicker still.
        Map<BlockData, Integer> byObject = new IdentityHashMap<>();
        int[] cells = new int[sizeX * sizeY * sizeZ];
        int index = 0;
        for (int y = 0; y < sizeY; y++) {
            for (int z = 0; z < sizeZ; z++) {
                for (int x = 0; x < sizeX; x++, index++) {
                    BlockData state = clipboard.get(x, y, z);
                    if (state == null) {
                        continue;
                    }
                    Integer id = byObject.get(state);
                    if (id == null) {
                        id = byState.computeIfAbsent(state, unseen -> byText.computeIfAbsent(unseen.getAsString(), text -> {
                            palette.add(text);
                            return palette.size() - 1;
                        }));
                        if (byObject.size() < 4_096) {
                            byObject.put(state, id);
                        }
                    }
                    cells[index] = id;
                }
            }
        }
        return new BlockVolume(sizeX, sizeY, sizeZ, palette, cells);
    }

    private static Box boxOf(Selection selection) {
        return new Box(selection.getMinX(), selection.getMinY(), selection.getMinZ(), selection.getMaxX(),
                selection.getMaxY(), selection.getMaxZ());
    }

    private void answer(Player player, int edit, Status status, long changed, String message) {
        send(player, new ServerMessage.EditResult(edit, status, changed, message));
    }

    private void send(Player player, ServerMessage message) {
        for (byte[] frame : Frames.split(message.encode())) {
            host.send(player, frame);
        }
    }

    private final class Session {
        private static final int NONE = Integer.MIN_VALUE;

        private final Frames.Joiner joiner = new Frames.Joiner(BlenderProtocol.MAX_CLIENT_MESSAGE_BYTES);
        private final MessageBudget budget = new MessageBudget(MESSAGES_PER_SECOND, MESSAGE_BURST, clock);
        private final Queue<byte[]> bulk = new ArrayDeque<>();
        private boolean ready;
        private boolean refused;
        private boolean complained;
        private boolean mayEdit;
        private ServerMessage.SelectionState selection;
        private ServerMessage.ClipboardState clipboard;
        private List<ServerMessage.Brush> brushes;
        private int runningEdit = NONE;
        private long preparing = NONE;
        /** When the list of kits was last sent. */
        private Long library;

        private void reset() {
            ready = false;
            selection = null;
            clipboard = null;
            brushes = null;
            bulk.clear();
        }
    }
}
