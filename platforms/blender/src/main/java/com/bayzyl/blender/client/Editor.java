package com.bayzyl.blender.client;

import com.bayzyl.blender.client.edit.HeldBuild;
import com.bayzyl.blender.client.link.ServerSession;
import com.bayzyl.blender.client.render.GhostBlocks;
import com.bayzyl.blender.client.render.GhostMesh;
import com.bayzyl.blender.client.render.GhostSlot;
import com.bayzyl.blender.geometry.Box;
import com.bayzyl.blender.geometry.Placement;
import com.bayzyl.blender.protocol.BlockVolume;
import com.bayzyl.blender.protocol.ServerMessage;
import com.bayzyl.blender.protocol.ServerMessage.EditResult.Status;
import com.google.common.base.Suppliers;
import net.minecraft.client.Minecraft;
import net.minecraft.core.BlockPos;
import net.minecraft.core.Direction;
import net.minecraft.util.Util;
import net.minecraft.world.level.block.Block;
import net.minecraft.world.level.block.Blocks;

import java.util.Optional;
import java.util.concurrent.CompletableFuture;
import java.util.function.Supplier;

/** What the player is doing with the mod: the build in their hands, the block they picked and the last message. */
public final class Editor {
    private static final long MESSAGE_MILLIS = 6_000;
    /** How long to show a box the server has not confirmed. */
    private static final long DRAFT_MILLIS = 1_500;
    /** A build with a running clock in it never stands still. After the player has been told once, Enter goes through. */
    private static final long TOLD_MILLIS = 10_000;
    /** A second press this soon after a question was not an answer to it. */
    private static final long READING_MILLIS = 400;
    private static final int NOT_WAITING = -1;

    private record Orientation(Object blocks, int turns, boolean flipX, boolean flipY, boolean flipZ) {
    }

    private final ServerSession session;
    private final GhostSlot ghost = new GhostSlot();
    private HeldBuild held;
    private Supplier<GhostBlocks> heldBlocks;
    private long heldClipboard;
    /** Compares the ghost with the world just before placing. Holds the new blocks if they are different. */
    private CompletableFuture<Optional<GhostBlocks>> checking;
    private int waitingFor = NOT_WAITING;
    private boolean confirmNext;
    private long askedAt;
    private long toldAt;
    private boolean stopping;
    private boolean wasReady;
    private boolean includeAir = true;
    private boolean includeEntities = true;
    private Block block = Blocks.STONE_BRICKS;
    private Box draft;
    private long draftUntil;
    private ServerMessage.EditResult seenResult;
    private String message = "";
    private boolean messageIsBad;
    private long messageUntil;
    private int messageNumber;

    public Editor(ServerSession session) {
        this.session = session;
    }

    public ServerSession session() {
        return session;
    }

    public HeldBuild held() {
        return held;
    }

    /** True from the moment the player places the held build until the server is done with it. */
    public boolean isPlacing() {
        return checking != null || waitingFor != NOT_WAITING;
    }

    /** True while the server puts back what an unfinished edit has changed. */
    public boolean isStopping() {
        return stopping;
    }

    public Block block() {
        return block;
    }

    public void chooseBlock(Block block) {
        this.block = block;
    }

    public boolean includeAir() {
        return includeAir;
    }

    public void toggleAir() {
        includeAir = !includeAir;
        heldChanged();
    }

    public boolean includeEntities() {
        return includeEntities;
    }

    public void toggleEntities() {
        includeEntities = !includeEntities;
        heldChanged();
    }

    /** The box to show: the one being drawn if there is one, and otherwise the server's. */
    public Box selection() {
        return draft != null ? draft : session.selectionBox();
    }

    /** Shows a box right away while the server is still hearing about it. Call it again to keep it up. */
    public void draftSelection(Box box) {
        draft = box;
        draftUntil = System.currentTimeMillis() + DRAFT_MILLIS;
    }

    /** Picks up the selected blocks. Returns false, with a message, if that is not possible. */
    public boolean pickUp() {
        Box box = selection();
        if (box == null) {
            return complain("Drag from one block to another to select something first.");
        }
        if (!mayStart()) {
            return false;
        }
        hold(HeldBuild.selection(box));
        if (box.volume() <= GhostBlocks.MAX_CELLS) {
            heldBlocks = Suppliers.memoize(GhostBlocks.capture(Minecraft.getInstance().level, box)::get);
        }
        return true;
    }

    /** Picks up the clipboard. Its blocks are fetched from the server the first time. */
    public boolean pickUpClipboard() {
        ServerMessage.ClipboardState clipboard = session.clipboard();
        if (!clipboard.present()) {
            return complain("The clipboard is empty. Copy something first.");
        }
        if (!mayStart()) {
            return false;
        }
        hold(HeldBuild.clipboard(clipboard.sizeX(), clipboard.sizeY(), clipboard.sizeZ()));
        heldClipboard = clipboard.revision();
        // Until the cursor finds the ground, it stands in front of the player. It must never be somewhere out of sight.
        var player = Minecraft.getInstance().player;
        Direction ahead = player.getDirection();
        BlockPos spot = player.blockPosition().relative(ahead, 6 + Math.max(clipboard.sizeX(), clipboard.sizeZ()) / 2);
        held.standOn(spot.getX(), spot.getY(), spot.getZ());
        session.wantClipboardBlocks();
        return true;
    }

    private void hold(HeldBuild build) {
        letGo();
        held = build;
        clearMessage();
    }

    private boolean mayStart() {
        if (!session.ready()) {
            return complain("Not connected to Bayzyl.");
        }
        if (!session.mayEdit()) {
            return complain("You do not have permission to edit here.");
        }
        if (session.running() != null) {
            return complain("Wait for the current edit to finish.");
        }
        return true;
    }

    /** True, with a message, while something is held. The world must not change under a ghost that shows it. */
    public boolean handsAreFull() {
        if (held == null) {
            return false;
        }
        complain(isPlacing() ? "Wait for the current edit to finish." : "Place it or press Esc first.");
        return true;
    }

    /** Puts everything down without changing the world. */
    public void letGo() {
        held = null;
        heldBlocks = null;
        checking = null;
        waitingFor = NOT_WAITING;
        stopping = false;
        confirmNext = false;
        toldAt = 0;
        ghost.clear();
    }

    /** Any change to the held build means a large edit must be confirmed again. */
    public void heldChanged() {
        confirmNext = false;
        if (held != null) {
            clearMessage();
        }
    }

    /** Asks the server to make the ghost real, once it is certain that the ghost is still true. */
    public void place() {
        if (held == null || isPlacing()) {
            return;
        }
        if (held.unchanged()) {
            complain("It is still where it started. Move it first.");
            return;
        }
        long now = System.currentTimeMillis();
        if (confirmNext && now - askedAt < READING_MILLIS || now - toldAt < READING_MILLIS) {
            return;
        }
        clearMessage();
        if (held.isClipboard() || heldBlocks == null || now - toldAt < TOLD_MILLIS) {
            send();
            return;
        }
        // The server moves what stands there now. Somebody may have changed it since the ghost was made.
        Supplier<GhostBlocks> before = heldBlocks;
        Supplier<GhostBlocks> after = GhostBlocks.capture(Minecraft.getInstance().level, held.source());
        checking = CompletableFuture.supplyAsync(() -> {
            GhostBlocks current = after.get();
            return current.sameAs(before.get()) ? Optional.empty() : Optional.of(current);
        }, Util.backgroundExecutor());
    }

    private void send() {
        Placement placement = held.placement();
        waitingFor = held.isClipboard() ? session.paste(placement, heldClipboard, includeAir, includeEntities, confirmNext)
                : session.transform(placement, held.isCopy(), held.copies(), includeAir, includeEntities, confirmNext);
    }

    private void finishChecking() {
        CompletableFuture<Optional<GhostBlocks>> done = checking;
        checking = null;
        if (done.isCompletedExceptionally() || done.join().isEmpty()) {
            send();
            return;
        }
        GhostBlocks current = done.join().get();
        heldBlocks = () -> current;
        confirmNext = false;
        toldAt = System.currentTimeMillis();
        say("This changed since you picked it up. Look again, then press Enter.", true);
    }

    public void cancelPlacing() {
        if (waitingFor != NOT_WAITING) {
            stopping = true;
            session.cancelRunning();
        }
        checking = null;
    }

    /** The ghost of the held build, or null while there is none to show. {@link #ghostState()} says why. */
    public GhostMesh heldGhost() {
        if (held == null) {
            return null;
        }
        if (heldBlocks == null && held.isClipboard() && session.clipboard().revision() == heldClipboard) {
            BlockVolume volume = session.clipboardBlocks();
            if (volume != null) {
                heldBlocks = Suppliers.memoize(() -> GhostBlocks.of(volume));
            }
        }
        if (heldBlocks == null) {
            return null;
        }
        Placement placement = held.placement();
        Box at = placement.destination();
        return ghost.get(new Orientation(heldBlocks, placement.quarterTurns(), placement.flipX(), placement.flipY(), placement.flipZ()),
                () -> GhostMesh.build(heldBlocks, placement, new BlockPos(at.minX(), at.minY(), at.minZ())));
    }

    public enum GhostState {
        SHOWN,
        LOADING,
        TOO_LARGE,
        FAILED
    }

    public GhostState ghostState() {
        if (heldBlocks == null) {
            return held.isClipboard() && session.clipboard().sendable() ? GhostState.LOADING : GhostState.TOO_LARGE;
        }
        return ghost.hasFailed() ? GhostState.FAILED : ghost.isLoading() ? GhostState.LOADING : GhostState.SHOWN;
    }

    /** Called every client tick. */
    public void tick() {
        ServerMessage.EditResult result = session.lastResult();
        if (result != seenResult) {
            seenResult = result;
            if (result != null) {
                hear(result);
            }
        }
        if (!session.ready()) {
            if (wasReady && !session.refusal().isEmpty()) {
                complain(session.refusal());
            }
            wasReady = false;
            reset();
            return;
        }
        wasReady = true;
        if (checking != null && checking.isDone()) {
            finishChecking();
        }
        if (session.giveUpOnSilence()) {
            letGo();
            complain("The server did not answer. Check whether anything changed before you try again.");
        }
        if (draft != null && (draft.equals(session.selectionBox()) || System.currentTimeMillis() > draftUntil)) {
            draft = null;
        }
        if (held == null || isPlacing()) {
            return;
        }
        if (held.isClipboard()) {
            if (session.clipboard().revision() != heldClipboard) {
                letGo();
                complain("Your clipboard changed, so nothing was pasted.");
            }
        } else if (draft == null && !held.source().equals(session.selectionBox())) {
            letGo();
            complain("Your selection changed, so nothing was moved.");
        }
    }

    private void hear(ServerMessage.EditResult result) {
        boolean mine = result.edit() == waitingFor;
        switch (result.status()) {
            case STARTED -> {
                return;
            }
            case DONE, STOPPED -> {
                if (mine) {
                    letGo();
                }
            }
            case NEEDS_CONFIRMATION -> {
                if (mine) {
                    waitingFor = NOT_WAITING;
                    stopping = false;
                    confirmNext = true;
                    askedAt = System.currentTimeMillis();
                }
            }
            case REFUSED -> {
                if (mine) {
                    waitingFor = NOT_WAITING;
                    stopping = false;
                }
            }
        }
        say(result.message(), result.status() == Status.REFUSED);
    }

    /** Forgets everything, as when leaving a server. */
    public void reset() {
        if (held != null) {
            letGo();
        }
        draft = null;
    }

    private boolean complain(String text) {
        say(text, true);
        return false;
    }

    public void say(String text, boolean bad) {
        message = text;
        messageIsBad = bad;
        messageUntil = System.currentTimeMillis() + MESSAGE_MILLIS;
        messageNumber++;
    }

    private void clearMessage() {
        messageUntil = 0;
    }

    /** The message to show now, or an empty string. */
    public String message() {
        return System.currentTimeMillis() < messageUntil ? message : "";
    }

    /** Goes up with every message, so that saying the same thing twice can be noticed. */
    public int messageNumber() {
        return messageNumber;
    }

    public boolean messageIsBad() {
        return messageIsBad;
    }
}
