package com.bayzyl.blender.client.view;

import com.bayzyl.blender.client.Editor;
import com.bayzyl.blender.client.edit.HeldBuild;
import com.bayzyl.blender.client.link.ServerSession;
import com.bayzyl.blender.geometry.Box;
import com.bayzyl.blender.protocol.ServerMessage;
import net.minecraft.client.Minecraft;
import net.minecraft.client.gui.components.EditBox;
import net.minecraft.world.item.ItemStack;

import java.util.Arrays;
import java.util.HashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;

/** The panels beside the build view: what is selected on the left, and blocks, brushes and kits on the right. */
final class Panels {
    static final int MARGIN = 6;
    static final int LEFT_WIDTH = 112;
    static final int RIGHT_WIDTH = 128;
    private static final int PAD = 5;
    private static final int CELL = 18;
    private static final String BLOCK_LIST = "Blocks";
    private static final int MAX_RADIUS = 60;
    /** Bayzyl refuses larger shapes, measured by the box around them. */
    private static final long MAX_SHAPE_BLOCKS = 1_000_000;
    /** Clicks closer together than this are a double-click, and nobody has read a question in between. */
    private static final long DOUBLE_CLICK_MILLIS = 400;
    private static final int MAX_HEIGHT = 128;
    private static final long SECOND_CLICK_MILLIS = 6_000;
    private static final List<String> TAB_TITLES = Arrays.stream(Tab.values()).map(tab -> tab.title).toList();

    private enum Tab {
        BLOCKS("Blocks"),
        BRUSHES("Brushes"),
        LIBRARY("Kits");

        private final String title;

        Tab(String title) {
            this.title = title;
        }
    }

    private enum BrushKind {
        SPHERE("Sphere", "sphere", true),
        CYLINDER("Cylinder", "cyl", true),
        PYRAMID("Pyramid", "pyramid", true),
        SMOOTH("Smooth", "smooth", false),
        RAISE("Raise", "raise", false),
        LOWER("Lower", "lower", false),
        FLATTEN("Flatten", "flatten", false),
        ERASE("Erase", "erase", false);

        private final String title;
        private final String command;
        private final boolean shape;

        BrushKind(String title, String command, boolean shape) {
            this.title = title;
            this.command = command;
            this.shape = shape;
        }
    }

    /** What the buttons on the left do. The build view supplies these, since keys do the same things. */
    interface Actions {
        void move();

        void turn();

        void flip();

        void copy();

        void repeat();

        void place();

        void cancel();

        void paste();

        boolean isCarrying();
    }

    private final Editor editor;
    private final Actions actions;
    private final Ui ui;
    private final EditBox search;
    private final BlockCatalog catalog = new BlockCatalog();
    private final PaletteReader palette = new PaletteReader();
    private Tab tab = Tab.BLOCKS;
    /** How far each list has been scrolled, by its title. */
    private final Map<String, Integer> scrolled = new HashMap<>();
    private BrushKind brush = BrushKind.SPHERE;
    private boolean hollow;
    private int radius = 5;
    private int height = 8;
    private String armedCommand = "";
    private long armedAt;

    Panels(Editor editor, Actions actions, Ui ui, EditBox search) {
        this.editor = editor;
        this.actions = actions;
        this.ui = ui;
        this.search = search;
        search.setResponder(text -> {
            catalog.search(text);
            scrolled.remove(BLOCK_LIST);
        });
    }

    /** Called when the build view opens, so the lists are up to date. */
    void opened() {
        editor.session().requestLibrary();
    }

    boolean showsSearch() {
        return tab == Tab.BLOCKS;
    }

    /**
     * Makes part of a panel scroll and returns how far it has been scrolled.
     *
     * @param hidden how many rows do not fit
     */
    private int scrolling(String list, int x, int y, int width, int height, int hidden) {
        int now = Math.clamp(scrolled.getOrDefault(list, 0), 0, Math.max(0, hidden));
        ui.wheel(x, y, width, height, steps -> scrolled.put(list, Math.clamp(now + steps, 0, Math.max(0, hidden))));
        return now;
    }

    void draw(int width, int height) {
        drawLeft(height);
        drawRight(width, height);
    }

    private void drawLeft(int screenHeight) {
        ServerSession session = editor.session();
        HeldBuild held = editor.held();
        Box box = editor.selection();
        int x = MARGIN + PAD;
        int width = LEFT_WIDTH - 2 * PAD;
        int rows = held == null ? 13 : 10;
        // Three lines of text, the buttons in three groups, and the same border all around.
        ui.panel(MARGIN, MARGIN, LEFT_WIDTH, PAD + 37 + rows * Ui.ROW + 10 + PAD);
        int y = MARGIN + PAD + 2;
        ui.text(held != null && held.isClipboard() ? "Clipboard" : "Selection", x, y, Theme.ACCENT);
        y += 11;
        Box shown = held != null && held.isClipboard() ? held.source() : box;
        if (shown == null) {
            ui.text("Drag across blocks", x, y, Theme.QUIET, width);
            ui.text("to select them", x, y + 10, Theme.QUIET, width);
        } else {
            ui.text(shown.sizeX() + " x " + shown.sizeY() + " x " + shown.sizeZ(), x, y, Theme.TEXT, width);
            ui.text(String.format(Locale.ROOT, "%,d blocks", shown.volume()), x, y + 10, Theme.QUIET, width);
        }
        y += 24;
        boolean mayEdit = session.mayEdit() && !editor.isPlacing();
        boolean something = mayEdit && (held != null || box != null);
        ui.button(x, y, width, "Move", "G", actions.isCarrying(), something, actions::move);
        y += Ui.ROW;
        ui.button(x, y, width, "Turn", "R", held != null && held.turns() != 0, something, actions::turn);
        y += Ui.ROW;
        ui.button(x, y, width, "Flip", "F", false, something, actions::flip);
        y += Ui.ROW;
        ui.button(x, y, width, "Copy, not move", "D", held != null && held.isCopy(), something && (held == null || !held.isClipboard()),
                actions::copy);
        y += Ui.ROW;
        ui.button(x, y, width, held != null && held.isCopy() ? "Copies: " + held.copies() : "Copies", "A",
                held != null && held.copies() > 1, mayEdit && held != null && held.isCopy(), actions::repeat);
        y += Ui.ROW + 5;
        if (held != null) {
            ui.button(x, y, width, editor.isPlacing() ? "Placing..." : "Place", editor.isPlacing() ? "" : "Enter", !editor.isPlacing(),
                    mayEdit, actions::place);
            y += Ui.ROW;
            ui.button(x, y, width, editor.isPlacing() ? "Stop" : "Cancel", "Esc", false, true, actions::cancel);
            y += Ui.ROW + 5;
        } else {
            String block = BlockCatalog.idOf(editor.block());
            ui.button(x, y, width, "Fill", "", false, something, () -> runOnSelection("set " + block));
            y += Ui.ROW;
            ui.button(x, y, width, "Walls", "", false, something, () -> runOnSelection("walls " + block));
            y += Ui.ROW;
            ui.button(x, y, width, "Smooth", "", false, something, () -> runOnSelection("smooth"));
            y += Ui.ROW;
            ui.button(x, y, width, "Clear", "Del", false, something, () -> runOnSelection("set air"));
            y += Ui.ROW;
            ui.button(x, y, width, "Paste", key("V"), false, mayEdit && session.clipboard().present(), actions::paste);
            y += Ui.ROW + 5;
        }
        ui.button(x, y, width, "Bring air along", "", editor.includeAir(), true, editor::toggleAir);
        y += Ui.ROW;
        ui.button(x, y, width, "Bring entities", "", editor.includeEntities(), true, editor::toggleEntities);
        y += Ui.ROW;
        int half = width / 2 - 1;
        ui.button(x, y, half, "Undo", key("Z"), false, mayEdit && held == null, () -> runHistory("undo"));
        ui.button(x + half + 2, y, half, "Redo", key("Y"), false, mayEdit && held == null, () -> runHistory("redo"));
    }

    static String key(String letter) {
        boolean mac = System.getProperty("os.name", "").toLowerCase(Locale.ROOT).contains("mac");
        return (mac ? "Cmd " : "Ctrl ") + letter;
    }

    private void drawRight(int screenWidth, int screenHeight) {
        int left = screenWidth - MARGIN - RIGHT_WIDTH;
        int bottom = screenHeight - 34;
        ui.panel(left, MARGIN, RIGHT_WIDTH, bottom - MARGIN);
        int x = left + PAD;
        int width = RIGHT_WIDTH - 2 * PAD;
        int y = MARGIN + PAD + 1;
        ui.tabs(x, y, width, TAB_TITLES, tab.ordinal(), index -> open(Tab.values()[index]));
        y += Ui.ROW + 4;
        switch (tab) {
            case BLOCKS -> drawBlocks(x, y, width, bottom - PAD);
            case BRUSHES -> drawBrushes(x, y, width, bottom - PAD);
            case LIBRARY -> drawLibrary(x, y, width, bottom - PAD);
        }
    }

    private void open(Tab wanted) {
        tab = wanted;
        search.setFocused(false);
        if (wanted != Tab.BLOCKS) {
            editor.session().requestLibrary();
        }
    }

    private void drawBlocks(int x, int y, int width, int bottom) {
        var graphics = ui.graphics();
        graphics.item(new ItemStack(editor.block()), x, y);
        ui.text(editor.block().getName().getString(), x + 20, y + 4, Theme.TEXT, width - 20);
        y += 19;
        search.setX(x);
        search.setY(y);
        search.setWidth(width);
        y += 17;

        Box box = editor.selection();
        List<PaletteReader.Share> shares = palette.shares(box);
        int paletteHeight = 15 + (shares.isEmpty() ? 0 : Math.min(3, (shares.size() + 1) / 2) * 17 + Ui.ROW + 1);
        int gridBottom = bottom - paletteHeight - 3;
        int columns = width / CELL;
        int rows = Math.max(1, (gridBottom - y) / CELL);
        List<BlockCatalog.Entry> found = catalog.found();
        int scroll = scrolling(BLOCK_LIST, x, y, width, rows * CELL, (found.size() + columns - 1) / columns - rows);
        for (int cell = 0; cell < rows * columns; cell++) {
            int index = scroll * columns + cell;
            if (index >= found.size()) {
                break;
            }
            BlockCatalog.Entry entry = found.get(index);
            int cellX = x + cell % columns * CELL;
            int cellY = y + cell / columns * CELL;
            boolean hovered = ui.over(cellX, cellY, CELL - 1, CELL - 1);
            if (entry.block() == editor.block() || hovered) {
                graphics.fill(cellX, cellY, cellX + CELL - 1, cellY + CELL - 1, hovered ? Theme.FIELD_HOVER : Theme.FIELD_ON);
            }
            graphics.item(entry.icon(), cellX, cellY);
            ui.spot(cellX, cellY, CELL - 1, CELL - 1, () -> editor.chooseBlock(entry.block()), null);
            if (hovered) {
                ui.tooltip(entry.icon().getHoverName().getString());
            }
        }
        if (found.isEmpty()) {
            ui.text("No block has that name", x, y + 3, Theme.QUIET, width);
        }
        drawPalette(x, gridBottom + 3, width, box, shares);
    }

    private void drawPalette(int x, int y, int width, Box box, List<PaletteReader.Share> shares) {
        boolean usable = box != null;
        ui.button(x, y, width, palette.hasRead(box) ? "In this selection" : "What is it made of?", "", palette.hasRead(box), usable,
                () -> readPalette(box));
        y += Ui.ROW + 2;
        for (int i = 0; i < Math.min(6, shares.size()); i++) {
            PaletteReader.Share share = shares.get(i);
            int cellX = x + i % 2 * (width / 2);
            int cellY = y + i / 2 * 17;
            boolean hovered = ui.over(cellX, cellY, width / 2 - 1, 16);
            if (hovered) {
                ui.graphics().fill(cellX, cellY, cellX + width / 2 - 1, cellY + 16, Theme.FIELD_HOVER);
                ui.tooltip(share.block().getName().getString() + ". Right-click to replace it with "
                        + editor.block().getName().getString());
            }
            ui.graphics().item(new ItemStack(share.block()), cellX, cellY);
            ui.text(share.percent() < 1 ? "<1%" : Math.round(share.percent()) + "%", cellX + 19, cellY + 4, Theme.TEXT);
            ui.spot(cellX, cellY, width / 2 - 1, 16, () -> editor.chooseBlock(share.block()),
                    () -> runOnSelection("replace " + BlockCatalog.idOf(share.block()) + " " + BlockCatalog.idOf(editor.block())));
        }
        if (!shares.isEmpty()) {
            y += Math.min(3, (shares.size() + 1) / 2) * 17;
            ui.button(x, y, width, "Fill with this mix", "", false, editor.session().mayEdit(),
                    () -> runOnSelection("set " + PaletteReader.mix(shares)));
        }
    }

    private void readPalette(Box box) {
        if (box.volume() > com.bayzyl.blender.client.render.GhostBlocks.MAX_CELLS) {
            editor.say("That selection is too large to count.", true);
            return;
        }
        palette.read(box);
    }

    private void drawBrushes(int x, int y, int width, int bottom) {
        int half = width / 2;
        for (BrushKind kind : BrushKind.values()) {
            int column = kind.ordinal() % 2;
            ui.button(x + column * half, y + kind.ordinal() / 2 * Ui.ROW, half - 1, kind.title, "", kind == brush, true, () -> brush = kind);
        }
        y += BrushKind.values().length / 2 * Ui.ROW + 5;
        int widest = widestRadius();
        radius = Math.min(radius, widest);
        ui.stepper(x, y, width, brush == BrushKind.PYRAMID ? "Size" : "Radius", radius, 1, widest, value -> radius = value);
        y += Ui.ROW + 1;
        if (brush == BrushKind.CYLINDER) {
            ui.stepper(x, y, width, "Height", height, 1, MAX_HEIGHT, value -> height = value);
            y += Ui.ROW + 1;
        }
        if (brush.shape) {
            ui.button(x, y, width, "Hollow", "", hollow, true, () -> hollow = !hollow);
            y += Ui.ROW + 1;
            ui.graphics().item(new ItemStack(editor.block()), x, y);
            ui.text(editor.block().getName().getString(), x + 20, y + 4, Theme.TEXT, width - 20);
            y += 19;
        }
        ui.button(x, y, width, "Put on held item", "", true, editor.session().mayEdit(), () -> run(brushCommand()));
        y += Ui.ROW + 1;
        ui.button(x, y, half - 1, "Wand", "", false, true, () -> run("wand"));
        ui.button(x + half, y, half - 1, "Clipboard", "", false, editor.session().mayEdit(), () -> run("brush clipboard"));
        y += Ui.ROW + 6;
        List<String> saved = editor.session().library().brushes();
        drawList(x, y, width, bottom, "Saved brushes", saved.size(), saved::get, index -> "", index -> run("brush load " + saved.get(index)));
    }

    private int widestRadius() {
        for (int candidate = MAX_RADIUS; candidate > 1; candidate--) {
            long side = 2L * candidate + 1;
            long blocks = switch (brush) {
                case SPHERE -> side * side * side;
                case CYLINDER -> side * side * height;
                case PYRAMID -> side * side * (candidate + 1);
                case SMOOTH, RAISE, LOWER, FLATTEN, ERASE -> 0;
            };
            if (blocks <= MAX_SHAPE_BLOCKS) {
                return candidate;
            }
        }
        return 1;
    }

    private String brushCommand() {
        String shape = (hollow && brush.shape ? "h" : "") + brush.command;
        String block = BlockCatalog.idOf(editor.block());
        // The commands ask for this before they fill a large shape blindly. Here the player sees the shape first.
        return switch (brush) {
            case SPHERE, PYRAMID -> "brush " + shape + " " + block + " " + radius + " confirm:true";
            case CYLINDER -> "brush " + shape + " " + block + " " + radius + " " + height + " confirm:true";
            case SMOOTH, RAISE, LOWER, FLATTEN, ERASE -> "brush " + shape + " " + radius;
        };
    }

    private void drawLibrary(int x, int y, int width, int bottom) {
        ServerMessage.Library library = editor.session().library();
        int middle = y + (bottom - y) * 3 / 5;
        drawList(x, y, width, middle, "Kits", library.kits().size(), index -> library.kits().get(index).name(),
                index -> library.kits().get(index).items() + " items",
                index -> run("kit load " + library.kits().get(index).name()));
        drawList(x, middle + 4, width, bottom, "Profiles", library.profiles().size(), index -> library.profiles().get(index).name(),
                index -> "", index -> run("profile load " + library.profiles().get(index).name()));
    }

    private void drawList(int x, int y, int width, int bottom, String title, int size, java.util.function.IntFunction<String> name,
                          java.util.function.IntFunction<String> detail, java.util.function.IntConsumer choose) {
        ui.text(title, x, y, Theme.QUIET);
        y += 11;
        if (size == 0) {
            ui.text("None saved yet", x, y + 2, Theme.FAINT);
            return;
        }
        int rows = Math.max(1, (bottom - y) / Ui.ROW);
        int first = scrolling(title, x, y, width, rows * Ui.ROW, size - rows);
        for (int row = 0; row < rows && first + row < size; row++) {
            int index = first + row;
            ui.button(x, y + row * Ui.ROW, width, name.apply(index), detail.apply(index), false, true, () -> choose.accept(index));
        }
    }

    /** Runs a command that changes the whole selection, asking for a second click when that is a lot of blocks. */
    void runOnSelection(String command) {
        Box box = editor.selection();
        if (box == null || editor.handsAreFull()) {
            return;
        }
        if (box.volume() <= com.bayzyl.blender.protocol.BlenderProtocol.CONFIRM_ABOVE_BLOCKS) {
            run(command);
            return;
        }
        long since = System.currentTimeMillis() - armedAt;
        if (command.equals(armedCommand) && since < SECOND_CLICK_MILLIS) {
            if (since > DOUBLE_CLICK_MILLIS) {
                armedCommand = "";
                run(command + " confirm:true");
            }
            return;
        }
        armedCommand = command;
        armedAt = System.currentTimeMillis();
        editor.say(String.format(Locale.ROOT, "That is %,d blocks. Do it again to go ahead.", box.volume()), false);
    }

    /** Undo or redo, which would pull the world out from under a held build. */
    void runHistory(String command) {
        if (!editor.handsAreFull()) {
            run(command);
        }
    }

    /** Runs one of Bayzyl's ordinary commands, so permissions, limits and undo work as they do in chat. */
    static void run(String command) {
        var connection = Minecraft.getInstance().getConnection();
        if (connection != null) {
            connection.sendCommand("bayzyl:" + command);
        }
    }
}
