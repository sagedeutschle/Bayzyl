package com.bayzyl.blender.client.view;

import com.bayzyl.blender.client.Editor;
import com.bayzyl.blender.client.edit.ArrowHandles;
import com.bayzyl.blender.client.edit.Axis;
import com.bayzyl.blender.client.edit.Facing;
import com.bayzyl.blender.client.edit.Handle;
import com.bayzyl.blender.client.edit.HeldBuild;
import com.bayzyl.blender.client.edit.SideHandles;
import com.bayzyl.blender.client.edit.Vec;
import com.bayzyl.blender.client.edit.ViewRay;
import com.bayzyl.blender.client.link.ServerSession;
import com.bayzyl.blender.client.render.GhostBlocks;
import com.bayzyl.blender.client.render.GhostMesh;
import com.bayzyl.blender.client.render.ViewState;
import com.bayzyl.blender.client.render.WorldOverlay;
import com.bayzyl.blender.geometry.Box;
import com.bayzyl.blender.geometry.Face;
import com.bayzyl.blender.protocol.ServerMessage.SelectionState;
import com.mojang.blaze3d.platform.InputConstants;
import net.fabricmc.fabric.api.client.keymapping.v1.KeyMappingHelper;
import net.minecraft.client.KeyMapping;
import net.minecraft.client.gui.GuiGraphicsExtractor;
import net.minecraft.client.gui.components.EditBox;
import net.minecraft.client.gui.screens.Screen;
import net.minecraft.client.input.KeyEvent;
import net.minecraft.client.input.MouseButtonEvent;
import net.minecraft.core.BlockPos;
import net.minecraft.network.chat.Component;
import net.minecraft.world.level.ClipContext;
import net.minecraft.world.phys.BlockHitResult;
import net.minecraft.world.phys.HitResult;
import net.minecraft.world.phys.Vec3;

import java.util.ArrayList;
import java.util.HashSet;
import java.util.List;
import java.util.Set;
import java.util.stream.Stream;

/**
 * The build view: the world with a mouse cursor in it. The left button works on the build, the right button looks
 * around and lets the movement keys fly, and the letter keys are tools whenever the right button is up.
 */
public final class BuildView extends Screen implements Panels.Actions {
    private static final double REACH = 300;
    /** Looking down more steeply than this, a carried build slides along the ground instead of up and down. */
    private static final double LOOKING_DOWN = 0.35;
    private static final long SEND_EVERY_MILLIS = 60;
    /** The game has no name for this key. */
    private static final int KEY_NUMPAD_MINUS = 86;
    /** The panels are drawn smaller than the game's own interface if they would otherwise take more of the window than this. */
    private static final double PANEL_SHARE = 0.32;
    /** With fewer screen pixels to one of our units, text is hard to read. */
    private static final int SMALLEST_SCALE = 2;
    private static final int HOTBAR_HEIGHT = 24;

    /** What the left button is in the middle of doing. */
    private sealed interface Drag {
        void moveTo(ViewRay ray);
    }

    private final Editor editor;
    private final WorldOverlay overlay;
    private final ViewState view;
    private final KeyMapping toggleKey;
    private final Ui ui;
    private final EditBox search;
    private final Panels panels;
    /** The size of one unit of our panels in units of the game's interface. */
    private double scale = 1;
    private boolean panelsHidden;
    private boolean open;
    private Drag drag;
    private Handle grabbedHandle;
    private Face grabbedSide;
    private boolean carrying;
    private Drag carry;
    private boolean looking;
    private double cursorX;
    private double cursorY;
    private double wheel;
    /** The box drawn in this drag, and the last one the server was told about. */
    private Box drawn;
    private Box sent;
    private long lastSent;
    /** Keys that are down, to tell a new press from the repeats that follow while a key is held. */
    private final Set<Integer> pressed = new HashSet<>();

    public BuildView(Editor editor, WorldOverlay overlay, ViewState view, KeyMapping toggleKey) {
        super(Component.translatable("bzlblender.view.title"));
        this.editor = editor;
        this.overlay = overlay;
        this.view = view;
        this.toggleKey = toggleKey;
        this.ui = new Ui(font);
        this.search = new EditBox(font, 0, 0, Panels.RIGHT_WIDTH - 10, 14, Component.translatable("bzlblender.view.search"));
        search.setHint(Component.translatable("bzlblender.view.search"));
        search.setMaxLength(60);
        this.panels = new Panels(editor, this, ui, search);
    }

    /** Runs when the view opens and whenever the window changes size. */
    @Override
    protected void init() {
        addWidget(search);
        int guiScale = minecraft.getWindow().getGuiScale();
        scale = (double) panelScale(guiScale, minecraft.getWindow().getWidth()) / guiScale;
        if (!open) {
            open = true;
            panels.opened();
            cursorX = minecraft.mouseHandler.getScaledXPos(minecraft.getWindow());
            cursorY = minecraft.mouseHandler.getScaledYPos(minecraft.getWindow());
            int openKey = KeyMappingHelper.getBoundKeyOf(toggleKey).getValue();
            if (InputConstants.isKeyDown(openKey)) {
                pressed.add(openKey);
            }
        }
    }

    /** The game would put the search box in focus after certain keys, and it would then swallow every tool key. */
    @Override
    protected void setInitialFocus() {
    }

    static int panelScale(int guiScale, int windowPixels) {
        int scale = guiScale;
        while (scale > SMALLEST_SCALE && (Panels.LEFT_WIDTH + Panels.RIGHT_WIDTH) * scale > windowPixels * PANEL_SHARE) {
            scale--;
        }
        return scale;
    }

    @Override
    public boolean isPauseScreen() {
        return false;
    }

    @Override
    public void extractBackground(GuiGraphicsExtractor graphics, int mouseX, int mouseY, float partialTick) {
        // The world is the background.
    }

    @Override
    public void removed() {
        stopLooking();
        open = false;
        drag = null;
        drawn = null;
        carrying = false;
        carry = null;
        grabbedHandle = null;
        grabbedSide = null;
        pressed.clear();
        setFocused(null);
        if (editor.held() != null && !editor.isPlacing()) {
            editor.letGo();
            editor.say("Let go. Nothing was changed.", false);
        }
        overlay.showHandles(false, null, null, false);
        super.removed();
    }

    @Override
    public void tick() {
        if (!editor.session().ready()) {
            onClose();
        }
    }

    // ---- drawing -------------------------------------------------------------------------------------------------

    @Override
    public void extractRenderState(GuiGraphicsExtractor graphics, int mouseX, int mouseY, float partialTick) {
        // The game leaves out the player's hand when its interface is hidden. By now the interface itself is already drawn.
        minecraft.gameRenderer.gameRenderState().guiRenderState.isHudHidden = true;
        if (!looking) {
            findHandleUnderCursor();
        }
        if (drawn != null) {
            // However long the mouse rests during a drag, the box stays.
            editor.draftSelection(drawn);
        }
        overlay.showHandles(!looking || drag != null, grabbedHandle, grabbedSide, drag != null);
        int x = (int) (mouseX / scale);
        int y = (int) (mouseY / scale);
        graphics.pose().pushMatrix();
        graphics.pose().scale((float) scale, (float) scale);
        ui.begin(graphics, scale, x, y);
        if (!panelsHidden) {
            panels.draw((int) (width / scale), (int) (height / scale));
        }
        if (showsSearch()) {
            search.extractRenderState(graphics, x, y, partialTick);
        }
        drawStatus(graphics, (int) (width / scale), (int) (height / scale));
        graphics.pose().popMatrix();
    }

    private boolean showsSearch() {
        return !panelsHidden && panels.showsSearch();
    }

    /** The strip above the hotbar: what is happening, and what can be done next. */
    private void drawStatus(GuiGraphicsExtractor graphics, int screenWidth, int screenHeight) {
        ServerSession.Running running = editor.session().running();
        String message = editor.message();
        String news = !message.isEmpty() ? message : editor.held() != null ? editor.held().readout() : "";
        int left = panelsHidden ? Panels.MARGIN : 2 * Panels.MARGIN + Panels.LEFT_WIDTH;
        int room = screenWidth - left - (panelsHidden ? Panels.MARGIN : 2 * Panels.MARGIN + Panels.RIGHT_WIDTH);
        List<String> newsLines = news.isEmpty() ? List.of() : Ui.pack(List.of(news), room - 14, ui::width);
        List<String> hintLines = Ui.pack(editor.isPlacing() ? List.of(progress(running)) : hints(), room - 14, ui::width);
        int widest = Stream.concat(newsLines.stream(), hintLines.stream()).mapToInt(ui::width).max().orElse(0);
        int stripWidth = Math.min(room, widest + 14);
        int stripHeight = 6 + 10 * (newsLines.size() + hintLines.size());
        int x = left + (room - stripWidth) / 2;
        int y = screenHeight - (int) (HOTBAR_HEIGHT / scale) - stripHeight - 2;
        ui.panel(x, y, stripWidth, stripHeight);
        if (running != null) {
            graphics.fill(x + 1, y + stripHeight - 2, x + 1 + (int) ((stripWidth - 2) * running.fraction()), y + stripHeight - 1, Theme.ACCENT);
        }
        y += 5;
        for (String line : newsLines) {
            ui.text(line, x + 7, y, !message.isEmpty() && editor.messageIsBad() ? Theme.BAD : Theme.TEXT);
            y += 10;
        }
        for (String line : hintLines) {
            ui.text(line, x + 7, y, Theme.QUIET);
            y += 10;
        }
    }

    private String progress(ServerSession.Running running) {
        String what = editor.isStopping() ? "Putting everything back" : "Placing";
        return running == null ? what : what + "  " + Math.round(running.fraction() * 100) + "%";
    }

    private List<String> hints() {
        List<String> hints = new ArrayList<>();
        if (editor.held() == null) {
            hints.addAll(editor.selection() == null ? List.of("Drag from block to block to select")
                    : List.of("Drag an arrow to move", "Pull a cube to resize"));
            hints.add("Hold right mouse to look and fly");
            if (panelsHidden) {
                hints.add("Tab shows the panels");
            }
            return hints;
        }
        String missing = whatTheGhostLeavesOut();
        if (!missing.isEmpty()) {
            hints.add(missing);
        }
        if (reachesPastTheWorld()) {
            hints.add("Part of this is past the build height");
        }
        if (carrying) {
            hints.add("Click to let go");
        }
        hints.addAll(List.of("X Y Z lock", "Type a distance", "Enter places", "Esc cancels"));
        return hints;
    }

    /** Says so when the ghost does not show everything, because a preview that leaves things out must admit it. */
    private String whatTheGhostLeavesOut() {
        GhostMesh ghost = editor.heldGhost();
        return switch (editor.ghostState()) {
            case LOADING -> "Preparing the ghost";
            case TOO_LARGE -> "Too large to show, so only its outline is drawn";
            case FAILED -> "The ghost could not be drawn, only its outline";
            case SHOWN -> ghost == null ? "" : ghost.cutShort() ? "The ghost shows only part of this build"
                    : !ghost.complete() ? "Part of this build is too far away to show"
                    : editor.held().copies() > WorldOverlay.copiesShown(ghost) ? "The last copies are drawn as outlines" : "";
        };
    }

    private boolean reachesPastTheWorld() {
        HeldBuild held = editor.held();
        try {
            Box first = held.placement().destination();
            Box last = held.placement().copy(held.copies()).destination();
            return Math.min(first.minY(), last.minY()) < minecraft.level.getMinY()
                    || Math.max(first.maxY(), last.maxY()) > minecraft.level.getMaxY();
        } catch (IllegalArgumentException pastTheEdge) {
            return false;
        }
    }

    // ---- mouse ---------------------------------------------------------------------------------------------------

    private ViewRay cursorRay() {
        return view.through(cursorX, cursorY, width, height);
    }

    private boolean overPanel(double x, double y) {
        return ui.covers(x / scale, y / scale);
    }

    private void findHandleUnderCursor() {
        if (drag != null) {
            return;
        }
        grabbedHandle = null;
        grabbedSide = null;
        if (carrying || editor.isPlacing() || !editor.session().mayEdit() || overPanel(cursorX, cursorY)) {
            return;
        }
        Box box = editor.held() != null ? editor.held().placement().destination() : editor.selection();
        if (box == null) {
            return;
        }
        Vec middle = SideHandles.middle(box);
        double size = view.arrowSize(middle);
        grabbedHandle = ArrowHandles.pick(cursorRay(), middle, size);
        if (grabbedHandle == null && editor.held() == null) {
            grabbedSide = SideHandles.pick(cursorRay(), box, size);
        }
    }

    @Override
    public void mouseMoved(double x, double y) {
        cursorX = x;
        cursorY = y;
        if (looking) {
            return;
        }
        if (drag != null) {
            drag.moveTo(cursorRay());
        } else if (carrying && editor.held() != null && !overPanel(x, y)) {
            if (carry == null) {
                carry = startCarry();
            } else {
                carry.moveTo(cursorRay());
            }
        }
    }

    @Override
    public boolean mouseClicked(MouseButtonEvent event, boolean doubleClick) {
        cursorX = event.x();
        cursorY = event.y();
        boolean right = event.button() == InputConstants.MOUSE_BUTTON_RIGHT;
        if (looking && !right) {
            // Movement can be bound to mouse buttons as well.
            KeyMapping.set(InputConstants.Type.MOUSE.getOrCreate(event.button()), true);
            return true;
        }
        if (!right && event.button() != InputConstants.MOUSE_BUTTON_LEFT) {
            return true;
        }
        double x = event.x() / scale;
        double y = event.y() / scale;
        if (showsSearch() && search.isMouseOver(x, y)) {
            setFocused(search);
            return search.mouseClicked(new MouseButtonEvent(x, y, event.buttonInfo()), doubleClick);
        }
        setFocused(null);
        if (ui.click(x, y, right)) {
            return true;
        }
        if (right) {
            startLooking();
        } else {
            press(event.hasShiftDown());
        }
        return true;
    }

    private void press(boolean extend) {
        if (isCarrying()) {
            carrying = false;
            carry = null;
            return;
        }
        findHandleUnderCursor();
        sent = editor.session().selectionBox();
        if (grabbedHandle != null) {
            if (editor.held() != null || editor.pickUp()) {
                drag = grab(grabbedHandle);
            }
        } else if (grabbedSide != null) {
            drag = pull(grabbedSide);
        } else if (editor.held() == null) {
            BlockHitResult hit = blockUnder(cursorRay());
            if (hit != null) {
                drag = mark(hit.getBlockPos(), extend ? editor.selection() : null);
            }
        }
    }

    @Override
    public boolean mouseReleased(MouseButtonEvent event) {
        if (event.button() == InputConstants.MOUSE_BUTTON_LEFT) {
            // Also while looking around, or the drag would go on without a button.
            endDrag();
        }
        if (event.button() == InputConstants.MOUSE_BUTTON_RIGHT) {
            stopLooking();
        } else if (looking) {
            KeyMapping.set(InputConstants.Type.MOUSE.getOrCreate(event.button()), false);
        }
        return true;
    }

    private void endDrag() {
        drag = null;
        if (drawn != null && !drawn.equals(sent)) {
            sendSelection(drawn);
        }
        drawn = null;
    }

    @Override
    public boolean mouseScrolled(double x, double y, double amountX, double amountY) {
        // Trackpads send many small amounts where a wheel sends whole steps.
        wheel = wheel * amountY < 0 ? amountY : wheel + amountY;
        int steps = (int) wheel;
        wheel -= steps;
        if (steps == 0) {
            return true;
        }
        if (overPanel(x, y)) {
            ui.scroll(x / scale, y / scale, -steps);
        } else if (editor.held() != null && !editor.isPlacing()) {
            Facing away = editor.held().lock() == null ? Facing.of(view.forward()) : alongLock(editor.held().lock());
            nudge(away, steps * (InputConstants.isKeyDown(InputConstants.KEY_LSHIFT) ? 8 : 1));
        }
        return true;
    }

    /** Away from the viewer along a locked axis, except that up is always up. */
    private Facing alongLock(Axis lock) {
        return new Facing(lock, lock != Axis.Y && view.forward().get(lock) < 0 ? -1 : 1);
    }

    private void nudge(Facing direction, int blocks) {
        int distance = direction.sign() * blocks;
        editor.held().moveBy(direction.axis() == Axis.X ? distance : 0, direction.axis() == Axis.Y ? distance : 0,
                direction.axis() == Axis.Z ? distance : 0);
        carry = null;
        editor.heldChanged();
    }

    /** Hands the mouse to the game's own look code, which knows the player's sensitivity settings. */
    private void startLooking() {
        if (!looking) {
            looking = true;
            InputConstants.grabMouse(minecraft.getWindow(), minecraft.getWindow().getScreenWidth() / 2.0,
                    minecraft.getWindow().getScreenHeight() / 2.0);
            minecraft.mouseHandler.mouseGrabbed = true;
            // Taking hold of the mouse can itself look like a movement, which would jerk the view.
            minecraft.mouseHandler.setIgnoreFirstMove();
            // Movement keys work as they do in play from here on. Those that are down already count too.
            KeyMapping.setAll();
            carry = null;
        }
    }

    private void stopLooking() {
        if (looking) {
            looking = false;
            minecraft.mouseHandler.mouseGrabbed = false;
            InputConstants.releaseMouse(minecraft.getWindow(), cursorX * minecraft.getWindow().getScreenWidth() / width,
                    cursorY * minecraft.getWindow().getScreenHeight() / height);
            minecraft.mouseHandler.resyncMousePosition();
            KeyMapping.releaseAll();
        }
    }

    private BlockHitResult blockUnder(ViewRay ray) {
        Vec end = ray.at(REACH);
        BlockHitResult hit = minecraft.level.clip(new ClipContext(at(ray.origin()), at(end), ClipContext.Block.OUTLINE,
                ClipContext.Fluid.NONE, minecraft.player));
        return hit.getType() == HitResult.Type.BLOCK ? hit : null;
    }

    private static Vec3 at(Vec point) {
        return new Vec3(point.x(), point.y(), point.z());
    }

    // ---- dragging ------------------------------------------------------------------------------------------------

    private Drag grab(Handle handle) {
        HeldBuild held = editor.held();
        Vec middle = SideHandles.middle(held.placement().destination());
        held.beginDrag();
        editor.heldChanged();
        ViewRay start = cursorRay();
        if (handle.along() != null) {
            return slideAlong(held, handle.along(), middle, start);
        }
        if (handle == Handle.RING) {
            Vec from = start.onPlane(middle, Axis.Y.unit());
            return from == null ? null : new TurnDrag(held, middle, ArrowHandles.angle(middle, from));
        }
        return slideOn(held, middle, handle == Handle.CENTER ? view.forward() : handle.across().unit(), handle.across(), start);
    }

    private static Drag slideAlong(HeldBuild held, Axis axis, Vec middle, ViewRay start) {
        double from = start.along(middle, axis.unit());
        return Double.isNaN(from) ? null : new AxisDrag(held, axis, middle, from);
    }

    private static Drag slideOn(HeldBuild held, Vec middle, Vec normal, Axis except, ViewRay start) {
        Vec from = start.onPlane(middle, normal);
        return from == null ? null : new PlaneDrag(held, middle, normal, except, from);
    }

    private record AxisDrag(HeldBuild held, Axis axis, Vec middle, double from) implements Drag {
        @Override
        public void moveTo(ViewRay ray) {
            held.dragAlong(axis, ray.along(middle, axis.unit()) - from);
        }
    }

    private record PlaneDrag(HeldBuild held, Vec middle, Vec normal, Axis except, Vec from) implements Drag {
        @Override
        public void moveTo(ViewRay ray) {
            Vec hit = ray.onPlane(middle, normal);
            if (hit != null) {
                held.dragBy(hit.minus(from), except);
            }
        }
    }

    private static final class TurnDrag implements Drag {
        private final HeldBuild held;
        private final Vec middle;
        private final double from;
        private int turned;

        TurnDrag(HeldBuild held, Vec middle, double from) {
            this.held = held;
            this.middle = middle;
            this.from = from;
        }

        @Override
        public void moveTo(ViewRay ray) {
            Vec hit = ray.onPlane(middle, Axis.Y.unit());
            if (hit != null) {
                int wanted = ArrowHandles.quarterTurns(from, ArrowHandles.angle(middle, hit));
                held.turn(wanted - turned);
                turned = wanted;
            }
        }
    }

    private Drag pull(Face side) {
        Box box = editor.selection();
        Vec spot = SideHandles.spot(box, side, view.arrowSize(SideHandles.middle(box)));
        Vec axis = SideHandles.axis(side).unit();
        double from = cursorRay().along(spot, axis);
        return Double.isNaN(from) ? null : new PullDrag(this, box, side, spot, axis, from);
    }

    private record PullDrag(BuildView view, Box box, Face side, Vec spot, Vec axis, double from) implements Drag {
        @Override
        public void moveTo(ViewRay ray) {
            double distance = ray.along(spot, axis) - from;
            if (!Double.isNaN(distance)) {
                view.drawSelection(box.withFace(side, SideHandles.pulled(box, side, distance)));
            }
        }
    }

    /** Starts a new selection, or stretches an existing one when {@code extended} is given. */
    private Drag mark(BlockPos from, Box extended) {
        MarkDrag marking = new MarkDrag(this, from, extended);
        if (extended != null) {
            marking.moveTo(cursorRay());
        }
        return marking;
    }

    private static final class MarkDrag implements Drag {
        private final BuildView view;
        private final BlockPos from;
        private final Box extended;
        private boolean moved;

        MarkDrag(BuildView view, BlockPos from, Box extended) {
            this.view = view;
            this.from = from;
            this.extended = extended;
        }

        @Override
        public void moveTo(ViewRay ray) {
            BlockHitResult hit = view.blockUnder(ray);
            if (hit == null) {
                return;
            }
            BlockPos to = hit.getBlockPos();
            if (extended != null) {
                view.drawSelection(new Box(Math.min(extended.minX(), to.getX()), Math.min(extended.minY(), to.getY()),
                        Math.min(extended.minZ(), to.getZ()), Math.max(extended.maxX(), to.getX()),
                        Math.max(extended.maxY(), to.getY()), Math.max(extended.maxZ(), to.getZ())));
            } else if (moved || !to.equals(from)) {
                // A plain click must not throw away the selection, so nothing happens until the mouse reaches another block.
                moved = true;
                view.drawSelection(Box.between(from.getX(), from.getY(), from.getZ(), to.getX(), to.getY(), to.getZ()));
            }
        }
    }

    private void drawSelection(Box wanted) {
        int low = minecraft.level.getMinY();
        int high = minecraft.level.getMaxY();
        Box box = new Box(wanted.minX(), Math.clamp(wanted.minY(), low, high), wanted.minZ(), wanted.maxX(),
                Math.clamp(wanted.maxY(), low, high), wanted.maxZ());
        drawn = box;
        editor.draftSelection(box);
        if (!box.equals(sent) && System.currentTimeMillis() - lastSent >= SEND_EVERY_MILLIS) {
            sendSelection(box);
        }
    }

    /** Sends the box as two corners, keeping each corner on the side it was on. */
    private void sendSelection(Box box) {
        sent = box;
        lastSent = System.currentTimeMillis();
        SelectionState now = editor.session().selection();
        boolean x = now.x1() <= now.x2();
        boolean y = now.y1() <= now.y2();
        boolean z = now.z1() <= now.z2();
        editor.session().select(x ? box.minX() : box.maxX(), y ? box.minY() : box.maxY(), z ? box.minZ() : box.maxZ(),
                x ? box.maxX() : box.minX(), y ? box.maxY() : box.minY(), z ? box.maxZ() : box.minZ());
    }

    private Drag startCarry() {
        HeldBuild held = editor.held();
        if (held.isClipboard() && held.lock() == null) {
            return new StandDrag(this, held);
        }
        held.beginDrag();
        editor.heldChanged();
        Vec middle = SideHandles.middle(held.placement().destination());
        ViewRay ray = cursorRay();
        if (held.lock() != null) {
            return slideAlong(held, held.lock(), middle, ray);
        }
        Axis still = Axis.Y;
        if (Math.abs(view.forward().y()) < LOOKING_DOWN) {
            still = Math.abs(view.forward().x()) > Math.abs(view.forward().z()) ? Axis.X : Axis.Z;
        }
        return slideOn(held, middle, still.unit(), still, ray);
    }

    /** Puts the clipboard on, beside or under whatever block is under the cursor, but never into it. */
    private record StandDrag(BuildView view, HeldBuild held) implements Drag {
        @Override
        public void moveTo(ViewRay ray) {
            BlockHitResult hit = view.blockUnder(ray);
            if (hit != null) {
                BlockPos next = hit.getBlockPos().relative(hit.getDirection());
                held.standAgainst(next.getX(), next.getY(), next.getZ(), hit.getDirection().getStepX(),
                        hit.getDirection().getStepY(), hit.getDirection().getStepZ());
            }
        }
    }

    // ---- keys ----------------------------------------------------------------------------------------------------

    @Override
    public boolean keyPressed(KeyEvent event) {
        boolean repeated = !pressed.add(event.key());
        if (search.isFocused()) {
            if (event.isEscape() || event.isConfirmation()) {
                setFocused(null);
                return true;
            }
            return super.keyPressed(event);
        }
        if (looking) {
            if (!repeated) {
                KeyMapping.set(InputConstants.getKey(event), true);
            }
            return true;
        }
        if (repeated && !mayRepeat(event.key())) {
            // Holding Enter must not confirm what it has just asked, and holding Ctrl+Z must not flood the server.
            return true;
        }
        if (event.isEscape()) {
            cancel();
            return true;
        }
        if (toggleKey.matches(event) && !event.hasControlDownWithQuirk()) {
            onClose();
            return true;
        }
        if (event.hasControlDownWithQuirk()) {
            return shortcut(letter(event), event.hasShiftDown());
        }
        switch (event.key()) {
            case InputConstants.KEY_RETURN, InputConstants.KEY_NUMPADENTER -> place();
            case InputConstants.KEY_BACKSPACE -> erase();
            case InputConstants.KEY_DELETE -> panels.runOnSelection("set air");
            case InputConstants.KEY_TAB -> panelsHidden = !panelsHidden;
            case InputConstants.KEY_UP -> nudgeSideways(0, 1);
            case InputConstants.KEY_DOWN -> nudgeSideways(0, -1);
            case InputConstants.KEY_LEFT -> nudgeSideways(-1, 0);
            case InputConstants.KEY_RIGHT -> nudgeSideways(1, 0);
            case InputConstants.KEY_PAGEUP -> nudgeHeld(new Facing(Axis.Y, 1));
            case InputConstants.KEY_PAGEDOWN -> nudgeHeld(new Facing(Axis.Y, -1));
            default -> {
                char digit = digit(event);
                if (digit != 0) {
                    type(digit);
                } else {
                    tool(letter(event), event.hasShiftDown());
                }
            }
        }
        return true;
    }

    @Override
    public boolean keyReleased(KeyEvent event) {
        pressed.remove(event.key());
        if (looking) {
            KeyMapping.set(InputConstants.getKey(event), false);
        }
        return true;
    }

    private static boolean mayRepeat(int key) {
        return switch (key) {
            case InputConstants.KEY_UP, InputConstants.KEY_DOWN, InputConstants.KEY_LEFT, InputConstants.KEY_RIGHT,
                 InputConstants.KEY_PAGEUP, InputConstants.KEY_PAGEDOWN, InputConstants.KEY_BACKSPACE -> true;
            default -> false;
        };
    }

    /** The letter printed on the key where the layout has one, and otherwise the one in that place on a US keyboard. */
    private static char letter(KeyEvent event) {
        int code = event.keycode();
        if (code >= 'a' && code <= 'z') {
            return (char) code;
        }
        int place = event.key() - InputConstants.KEY_A;
        return place >= 0 && place < 26 ? (char) ('a' + place) : 0;
    }

    private static char digit(KeyEvent event) {
        int key = event.key();
        if (key >= InputConstants.KEY_1 && key <= InputConstants.KEY_9) {
            return (char) ('1' + key - InputConstants.KEY_1);
        }
        if (key >= InputConstants.KEY_NUMPAD1 && key < InputConstants.KEY_NUMPAD1 + 9) {
            return (char) ('1' + key - InputConstants.KEY_NUMPAD1);
        }
        if (key == InputConstants.KEY_0 || key == InputConstants.KEY_NUMPAD0) {
            return '0';
        }
        // Many keyboards have their minus somewhere other than a US one.
        return event.keycode() == '-' || key == InputConstants.KEY_MINUS || key == KEY_NUMPAD_MINUS ? '-' : 0;
    }

    private boolean shortcut(char letter, boolean shift) {
        switch (letter) {
            case 'c' -> panels.runOnSelection("copy");
            case 'x' -> panels.runOnSelection("cut");
            case 'v' -> paste();
            case 'z' -> panels.runHistory(shift ? "redo" : "undo");
            case 'y' -> panels.runHistory("redo");
            default -> {
                return false;
            }
        }
        return true;
    }

    private void tool(char letter, boolean shift) {
        switch (letter) {
            case 'g' -> move();
            case 'r' -> turn(shift ? -1 : 1);
            case 'f' -> flip();
            case 'd' -> copy();
            case 'a' -> repeat(shift ? -1 : 1);
            case 'x' -> lock(Axis.X);
            case 'y' -> lock(Axis.Y);
            case 'z' -> lock(Axis.Z);
            default -> {
                // Not a tool.
            }
        }
    }

    private boolean isHolding() {
        return editor.held() != null && !editor.isPlacing() || editor.held() == null && editor.pickUp();
    }

    private void lock(Axis axis) {
        if (isHolding()) {
            editor.held().toggleLock(axis);
            carry = null;
        }
    }

    private void type(char digit) {
        if (isHolding()) {
            editor.held().type(digit, Facing.of(view.forward()));
            // The number is exact, so the mouse must not go on changing it.
            carrying = false;
            carry = null;
            editor.heldChanged();
        }
    }

    private void erase() {
        if (editor.held() != null && !editor.isPlacing()) {
            editor.held().backspace();
            editor.heldChanged();
        }
    }

    private void nudgeHeld(Facing direction) {
        if (isHolding()) {
            nudge(direction, 1);
        }
    }

    /** Arrow keys move the way they point on screen. */
    private void nudgeSideways(int right, int away) {
        Vec look = view.forward();
        boolean alongX = Math.abs(look.x()) > Math.abs(look.z());
        int ahead = alongX ? (look.x() < 0 ? -1 : 1) : (look.z() < 0 ? -1 : 1);
        if (away != 0) {
            nudgeHeld(new Facing(alongX ? Axis.X : Axis.Z, ahead * away));
        } else {
            // To the right of east is south, and to the right of south is west.
            nudgeHeld(new Facing(alongX ? Axis.Z : Axis.X, alongX ? ahead * right : -ahead * right));
        }
    }

    // ---- what the panel buttons and keys share -------------------------------------------------------------------

    @Override
    public void move() {
        if (isCarrying()) {
            carrying = false;
            carry = null;
        } else if (isHolding()) {
            carrying = true;
            carry = null;
        }
    }

    @Override
    public boolean isCarrying() {
        return carrying && editor.held() != null;
    }

    @Override
    public void turn() {
        turn(1);
    }

    private void turn(int quarterTurns) {
        if (isHolding()) {
            editor.held().turn(quarterTurns);
            carry = null;
            editor.heldChanged();
        }
    }

    @Override
    public void flip() {
        if (isHolding()) {
            Axis lock = editor.held().lock();
            editor.held().flip(lock != null ? lock : Facing.of(view.forward()).axis());
            editor.heldChanged();
        }
    }

    @Override
    public void copy() {
        if (isHolding() && !editor.held().isClipboard()) {
            editor.held().toggleCopy();
            editor.heldChanged();
        }
    }

    @Override
    public void repeat() {
        repeat(1);
    }

    private void repeat(int change) {
        if (editor.held() != null && !editor.isPlacing()) {
            if (editor.held().addCopy(change)) {
                editor.heldChanged();
            } else {
                editor.say("Press D to copy first. A move cannot be repeated.", true);
            }
        }
    }

    @Override
    public void paste() {
        if (!editor.handsAreFull() && editor.pickUpClipboard()) {
            carrying = true;
            carry = startCarry();
            carry.moveTo(cursorRay());
        }
    }

    @Override
    public void place() {
        if (editor.held() != null) {
            // From here on the ghost must stay where the server is told to build.
            endDrag();
            carrying = false;
            carry = null;
            editor.place();
        }
    }

    @Override
    public void cancel() {
        drag = null;
        carrying = false;
        carry = null;
        if (editor.isPlacing()) {
            editor.cancelPlacing();
        } else if (editor.held() != null) {
            editor.letGo();
        } else {
            onClose();
        }
    }
}
