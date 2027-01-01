package com.bayzyl.blender.server;

import com.bayzyl.BulkEditsFixture;
import com.bayzyl.Clipboard;
import com.bayzyl.ClipboardManager;
import com.bayzyl.SelectionManager;
import com.bayzyl.blender.geometry.Box;
import com.bayzyl.blender.geometry.Placement;
import com.bayzyl.blender.protocol.BlenderProtocol;
import com.bayzyl.blender.protocol.ClientMessage;
import com.bayzyl.blender.protocol.Frames;
import com.bayzyl.blender.protocol.ServerMessage;
import com.bayzyl.security.CommandCapability;
import com.bayzyl.testsupport.MemoryWorld;
import org.bukkit.Location;
import org.bukkit.block.BlockState;
import org.bukkit.block.data.BlockData;
import org.bukkit.entity.Player;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

import java.util.ArrayList;
import java.util.EnumSet;
import java.util.List;
import java.util.Set;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

final class BlenderLinkTest {
    private static final Box HUT = new Box(0, 64, 0, 3, 66, 3);

    private final MemoryWorld memory = new MemoryWorld();
    private final UUID id = UUID.randomUUID();
    private final Player player = mock(Player.class);
    private final SelectionManager selections = new SelectionManager();
    private final ClipboardManager clipboards = new ClipboardManager();
    private final BulkEditsFixture edits = new BulkEditsFixture(selections, memory);
    private final FakeHost host = new FakeHost();
    private final BlenderLink link = new BlenderLink(host, selections, clipboards, edits.edits(), "0.3.0-test", () -> host.now);

    @BeforeEach
    void setUp() {
        when(player.getUniqueId()).thenReturn(id);
        when(player.getWorld()).thenReturn(memory.world());
        when(player.isOnline()).thenReturn(true);
        for (int x = 0; x <= 3; x++) {
            memory.set(x, 64, 0, "minecraft:stone");
        }
    }

    private void say(ClientMessage message) {
        Frames.split(message.encode()).forEach(frame -> link.receive(player, frame));
    }

    private void join() {
        say(new ClientMessage.Hello(BlenderProtocol.VERSION, "0.1.0"));
    }

    private void select(Box box) {
        selections.setCuboid(id, new Location(memory.world(), box.minX(), box.minY(), box.minZ()),
                new Location(memory.world(), box.maxX(), box.maxY(), box.maxZ()));
    }

    private <T extends ServerMessage> List<T> heard(Class<T> type) {
        return host.sent.stream().filter(type::isInstance).map(type::cast).toList();
    }

    private <T extends ServerMessage> T last(Class<T> type) {
        List<T> all = heard(type);
        assertFalse(all.isEmpty(), "no " + type.getSimpleName() + " was sent; got " + host.sent);
        return all.getLast();
    }

    @Test
    void aPlayerWithoutTheModIsNeverSentAnything() {
        select(HUT);
        link.tick(List.of(player));
        assertTrue(host.sent.isEmpty());
        assertFalse(host.overlay);
    }

    @Test
    void helloIsAnsweredWithTheLimitsAndEverythingThePlayerHolds() {
        select(HUT);
        host.brushes = List.of(new ServerMessage.Brush(0, "Sphere", "stone", ServerMessage.BrushShape.SPHERE,
                ServerMessage.BrushAim.TARGET_BLOCK, 5, 5, 5, 0, 64, false, false));
        join();

        ServerMessage.Welcome welcome = last(ServerMessage.Welcome.class);
        assertEquals("0.3.0-test", welcome.pluginVersion());
        assertTrue(welcome.mayEdit());
        ServerMessage.SelectionState state = last(ServerMessage.SelectionState.class);
        assertTrue(state.complete());
        assertEquals(3, state.x2());
        assertFalse(last(ServerMessage.ClipboardState.class).present());
        assertEquals(host.brushes, last(ServerMessage.BrushBar.class).brushes());
        assertTrue(host.overlay, "the mod draws the box now, so the particles stop");
    }

    @Test
    void differentVersionsAreToldWhichSideIsOlder() {
        say(new ClientMessage.Hello(BlenderProtocol.VERSION - 1, "0.0.9"));
        assertEquals(ServerMessage.Refused.Reason.OLD_MOD, last(ServerMessage.Refused.class).reason());
        say(new ClientMessage.Hello(BlenderProtocol.VERSION + 1, "9.0"));
        assertEquals(ServerMessage.Refused.Reason.OLD_PLUGIN, last(ServerMessage.Refused.class).reason());
        assertTrue(heard(ServerMessage.Welcome.class).isEmpty());
        assertFalse(host.overlay);
    }

    @Test
    void playersWithoutPermissionAreRefusedAndLosingItEndsTheLink() {
        host.allowed.clear();
        join();
        assertEquals(ServerMessage.Refused.Reason.NO_PERMISSION, last(ServerMessage.Refused.class).reason());

        host.allowed.addAll(Set.of(CommandCapability.USE, CommandCapability.EDIT));
        join();
        assertTrue(host.overlay);
        host.allowed.clear();
        for (int i = 0; i < 50; i++) {
            link.tick(List.of(player));
        }
        assertEquals(2, heard(ServerMessage.Refused.class).size());
        assertFalse(host.overlay);
    }

    @Test
    void stateIsOnlySentWhenItChanges() {
        select(HUT);
        join();
        host.sent.clear();
        for (int i = 0; i < 20; i++) {
            link.tick(List.of(player));
        }
        assertTrue(host.sent.isEmpty(), "sent " + host.sent);

        select(HUT.shifted(1, 0, 0));
        link.tick(List.of(player));
        assertEquals(1, heard(ServerMessage.SelectionState.class).size());
        assertEquals(1, last(ServerMessage.SelectionState.class).x1());
    }

    @Test
    void aSelectionInAnotherWorldIsNotShownHere() {
        select(HUT);
        join();
        when(player.getWorld()).thenReturn(new MemoryWorld().world());
        link.tick(List.of(player));
        assertFalse(last(ServerMessage.SelectionState.class).first());
    }

    @Test
    void draggingAHandleMovesTheSelectionWithinTheWorld() {
        join();
        say(new ClientMessage.SetSelection(5, 70, 5, 1, 4_000, 2));
        assertEquals(MemoryWorld.MAX_Y - 1, selections.get(id).getMaxY());
        assertEquals(1, selections.get(id).getMinX());
        say(new ClientMessage.ClearSelection());
        assertNull(selections.get(id));
    }

    @Test
    void aMoveRunsAndReportsBack() {
        select(HUT);
        join();
        say(new ClientMessage.Transform(5, Placement.shift(HUT, 10, 0, 0), false, 1, true, true, false));
        assertEquals(ServerMessage.EditResult.Status.STARTED, last(ServerMessage.EditResult.class).status());
        edits.tickUntilIdle();

        ServerMessage.EditResult result = last(ServerMessage.EditResult.class);
        assertEquals(5, result.edit());
        assertEquals(ServerMessage.EditResult.Status.DONE, result.status());
        assertEquals("minecraft:stone", memory.get(12, 64, 0));
        assertEquals("minecraft:air", memory.get(2, 64, 0));
        ServerMessage.SelectionState selection = last(ServerMessage.SelectionState.class);
        assertEquals(10, selection.x1(), "the selection follows the build");
        assertTrue(host.sent.indexOf(selection) < host.sent.indexOf(result),
                "the mod must know the new selection when it hears that the move is done, or it shows the old one again");
    }

    /** The builder holds a ghost of one box while the server has moved on to another. */
    @Test
    void aMoveOfAnOutdatedSelectionIsRefused() {
        select(HUT);
        join();
        select(HUT.shifted(0, 0, 1));
        say(new ClientMessage.Transform(1, Placement.shift(HUT, 10, 0, 0), false, 1, true, true, true));

        ServerMessage.EditResult result = last(ServerMessage.EditResult.class);
        assertEquals(ServerMessage.EditResult.Status.REFUSED, result.status());
        assertTrue(result.message().contains("selection changed"), result.message());
        assertEquals("minecraft:stone", memory.get(2, 64, 0));
    }

    @Test
    void editingNeedsTheEditPermission() {
        host.allowed.remove(CommandCapability.EDIT);
        select(HUT);
        join();
        assertFalse(last(ServerMessage.Welcome.class).mayEdit());
        say(new ClientMessage.Transform(1, Placement.shift(HUT, 10, 0, 0), false, 1, true, true, true));
        assertEquals(ServerMessage.EditResult.Status.REFUSED, last(ServerMessage.EditResult.class).status());
        assertFalse(edits.edits().isBusy(id));
    }

    @Test
    void anotherRunningEditIsRespected() {
        select(HUT);
        join();
        host.busy = true;
        say(new ClientMessage.Transform(1, Placement.shift(HUT, 10, 0, 0), false, 1, true, true, true));
        assertTrue(last(ServerMessage.EditResult.class).message().contains("current edit"));
    }

    @Test
    void cancellingPutsBackWhatWasMoved() {
        select(HUT);
        join();
        say(new ClientMessage.Transform(9, Placement.shift(HUT, 10, 0, 0), false, 1, true, true, false));
        edits.tick();
        edits.tick();
        edits.tick();
        say(new ClientMessage.CancelEdit(4));
        assertTrue(edits.edits().isBusy(id), "a late cancel for another edit must not stop this one");
        say(new ClientMessage.CancelEdit(9));
        edits.tickUntilIdle();
        assertEquals(ServerMessage.EditResult.Status.STOPPED, last(ServerMessage.EditResult.class).status());
        assertEquals("minecraft:stone", memory.get(2, 64, 0));
        assertEquals("minecraft:air", memory.get(12, 64, 0));
    }

    @Test
    void theClipboardIsAnnouncedAndSentOnRequest() {
        BlockData[] data = {memory.data("minecraft:stone"), memory.data("minecraft:air"), null, memory.data("minecraft:stone")};
        clipboards.set(id, new Clipboard(2, 1, 2, data, new BlockState[4], List.of(),
                new Location(memory.world(), 0, 0, 0), -4, 1, 6));
        join();
        ServerMessage.ClipboardState state = last(ServerMessage.ClipboardState.class);
        assertTrue(state.present() && state.sendable());
        assertEquals(-4, state.offsetX());

        say(new ClientMessage.RequestClipboard(state.revision() + 1));
        assertTrue(heard(ServerMessage.ClipboardVolume.class).isEmpty(), "an outdated request is ignored");
        say(new ClientMessage.RequestClipboard(state.revision()));
        link.tick(List.of(player));
        ServerMessage.ClipboardVolume volume = last(ServerMessage.ClipboardVolume.class);
        assertEquals("minecraft:stone", volume.volume().at(0, 0, 0));
        assertEquals("minecraft:air", volume.volume().at(0, 0, 1), "a gap is shown as air");
    }

    @Test
    void theClipboardIsPastedWhereTheGhostStood() {
        BlockData[] data = {memory.data("minecraft:gold_block"), memory.data("minecraft:stone")};
        clipboards.set(id, new Clipboard(2, 1, 1, data, new BlockState[2], List.of(),
                new Location(memory.world(), 0, 0, 0), 0, 0, 0));
        join();
        long revision = last(ServerMessage.ClipboardState.class).revision();
        say(new ClientMessage.Paste(3, revision, 20, 70, 20, 1, false, false, false, true, true, false));
        edits.tickUntilIdle();
        assertEquals("minecraft:gold_block", memory.get(20, 70, 20));
        assertEquals("minecraft:stone", memory.get(20, 70, 21));

        say(new ClientMessage.Paste(4, revision - 1, 30, 70, 20, 0, false, false, false, true, true, false));
        assertTrue(last(ServerMessage.EditResult.class).message().contains("clipboard changed"));
    }

    @Test
    void brokenBytesCostOnlyThatMessage() {
        join();
        link.receive(player, new byte[0]);
        link.receive(player, new byte[]{3, 99, 1, 2});
        link.receive(player, new byte[]{(byte) 0xFF});
        say(new ClientMessage.RequestLibrary());
        assertEquals(host.library, last(ServerMessage.Library.class));
    }

    /** After the plugin is reloaded, mods go on talking to a link that has never heard of them. */
    @Test
    void anUnknownModIsAskedToGreetAgain() {
        select(HUT);
        say(new ClientMessage.Transform(1, Placement.shift(HUT, 10, 0, 0), false, 1, true, true, true));
        say(new ClientMessage.ClearSelection());
        assertEquals(ServerMessage.Refused.Reason.NOT_GREETED, last(ServerMessage.Refused.class).reason());
        assertEquals(0, selections.get(id).getMinX());
        assertFalse(edits.edits().isBusy(id));
        join();
        assertTrue(last(ServerMessage.Welcome.class).mayEdit());
    }

    @Test
    void permissionIsCheckedOnEveryRequest() {
        select(HUT);
        join();
        host.allowed.clear();
        say(new ClientMessage.ClearSelection());
        assertEquals(ServerMessage.Refused.Reason.NO_PERMISSION, last(ServerMessage.Refused.class).reason());
        assertEquals(0, selections.get(id).getMinX());
        host.sent.clear();
        say(new ClientMessage.ClearSelection());
        assertTrue(host.sent.isEmpty(), "a refused mod is not refused again and again");
    }

    @Test
    void oneModsTroubleDoesNotKeepTheOthersWaiting() {
        Player other = mock(Player.class);
        when(other.getUniqueId()).thenReturn(UUID.randomUUID());
        when(other.getWorld()).thenReturn(memory.world());
        when(other.getName()).thenReturn("Broken");
        for (byte[] frame : Frames.split(new ClientMessage.Hello(BlenderProtocol.VERSION, "0.1.0").encode())) {
            link.receive(other, frame);
        }
        join();
        host.troubleWith = other;
        select(HUT.shifted(1, 0, 0));
        for (int i = 0; i < 30; i++) {
            link.tick(List.of(other, player));
        }
        assertEquals(1, last(ServerMessage.SelectionState.class).x1());
        assertEquals(1, host.reports, "the same trouble is reported once");
    }

    @Test
    void anEditThatFailsToStartIsAnswered() {
        select(HUT);
        join();
        host.busyFails = true;
        say(new ClientMessage.Transform(6, Placement.shift(HUT, 10, 0, 0), false, 1, true, true, true));
        ServerMessage.EditResult result = last(ServerMessage.EditResult.class);
        assertEquals(6, result.edit());
        assertEquals(ServerMessage.EditResult.Status.REFUSED, result.status());
        assertEquals(1, host.reports);
    }

    @Test
    void aClipboardThatTurnsOutTooLargeToSendIsCalledOff() {
        BlockData[] data = {memory.data("minecraft:stone")};
        clipboards.set(id, new Clipboard(1, 1, 1, data, new BlockState[1], List.of(),
                new Location(memory.world(), 0, 0, 0), 0, 0, 0));
        join();
        assertTrue(last(ServerMessage.ClipboardState.class).sendable());
        host.computesNothing = true;
        say(new ClientMessage.RequestClipboard(last(ServerMessage.ClipboardState.class).revision()));
        assertFalse(last(ServerMessage.ClipboardState.class).sendable(), "the mod must not wait for blocks that never come");
    }

    @Test
    void aFloodIsDroppedWithoutLosingTheLink() {
        join();
        for (int i = 0; i < 5_000; i++) {
            say(new ClientMessage.RequestLibrary());
        }
        assertEquals(1, heard(ServerMessage.Library.class).size(), "listing every kit is not done a hundred times a tick");
        host.now += 5_000_000_000L;
        host.sent.clear();
        say(new ClientMessage.RequestLibrary());
        assertEquals(1, heard(ServerMessage.Library.class).size());
    }

    @Test
    void leavingForgetsThePlayer() {
        join();
        link.forget(id);
        host.sent.clear();
        select(HUT);
        link.tick(List.of(player));
        assertTrue(host.sent.isEmpty());
    }

    private static final class FakeHost implements BlenderHost {
        private final List<ServerMessage> sent = new ArrayList<>();
        private final Frames.Joiner joiner = new Frames.Joiner(BlenderProtocol.MAX_SERVER_MESSAGE_BYTES);
        private final Set<CommandCapability> allowed = EnumSet.of(CommandCapability.USE, CommandCapability.EDIT);
        private final ServerMessage.Library library =
                new ServerMessage.Library(List.of(), List.of(new ServerMessage.Profile("night", "")), List.of());
        private List<ServerMessage.Brush> brushes = List.of();
        private boolean overlay;
        private boolean busy;
        private boolean busyFails;
        private Player troubleWith;
        private boolean computesNothing;
        private int reports;
        private long now;

        @Override
        public void send(Player player, byte[] frame) {
            byte[] message = joiner.accept(frame);
            if (message != null) {
                sent.add(ServerMessage.decode(message));
            }
        }

        @Override
        public boolean may(Player player, CommandCapability capability) {
            return allowed.contains(capability);
        }

        @Override
        public boolean trusted(Player player) {
            return false;
        }

        @Override
        public boolean busy(UUID playerId) {
            if (busyFails) {
                throw new IllegalStateException("Something is wrong with this player");
            }
            return busy;
        }

        @Override
        public void beforeEdit(Player player, String description) {
        }

        @Override
        public List<ServerMessage.Brush> brushes(Player player) {
            if (player == troubleWith) {
                throw new IllegalStateException("There is something odd in this hotbar");
            }
            return brushes;
        }

        @Override
        public ServerMessage.Library library() {
            return library;
        }

        @Override
        public int outlineColor(Player player) {
            return 0x78FFA5;
        }

        @Override
        public void showOverlay(UUID playerId, boolean modDrawsIt) {
            overlay = modDrawsIt;
        }

        @Override
        public void report(String what, Throwable failure) {
            reports++;
        }

        @Override
        public <T> void compute(java.util.function.Supplier<T> work, java.util.function.Consumer<T> then) {
            then.accept(computesNothing ? null : work.get());
        }
    }
}
