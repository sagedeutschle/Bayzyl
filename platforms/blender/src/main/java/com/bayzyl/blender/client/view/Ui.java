package com.bayzyl.blender.client.view;

import net.minecraft.client.gui.Font;
import net.minecraft.client.gui.GuiGraphicsExtractor;
import net.minecraft.network.chat.Component;

import java.util.ArrayList;
import java.util.List;
import java.util.function.IntConsumer;
import java.util.function.ToIntFunction;

/**
 * Draws simple panels and remembers what was clickable. Panels are described afresh every frame, so what can be
 * clicked is always exactly what is on screen.
 */
final class Ui {
    static final int ROW = 13;
    private static final String BETWEEN_HINTS = "   ";

    private record Spot(int left, int top, int right, int bottom, Runnable onClick, Runnable onRightClick) {
        boolean contains(double x, double y) {
            return x >= left && x < right && y >= top && y < bottom;
        }
    }

    private record Wheel(int left, int top, int right, int bottom, IntConsumer turn) {
    }

    private final Font font;
    private final List<Wheel> wheels = new ArrayList<>();
    private final List<Spot> spots = new ArrayList<>();
    private final List<Spot> areas = new ArrayList<>();
    private GuiGraphicsExtractor graphics;
    private double scale = 1;
    private int mouseX;
    private int mouseY;

    Ui(Font font) {
        this.font = font;
    }

    /**
     * Starts a new frame.
     *
     * @param scale the size of one of our units, in units of the game's own interface
     */
    void begin(GuiGraphicsExtractor graphics, double scale, int mouseX, int mouseY) {
        this.graphics = graphics;
        this.scale = scale;
        this.mouseX = mouseX;
        this.mouseY = mouseY;
        spots.clear();
        areas.clear();
        wheels.clear();
    }

    /** Makes a part of the screen listen to the mouse wheel. Turning it towards the player is positive. */
    void wheel(int x, int y, int width, int height, IntConsumer turn) {
        wheels.add(new Wheel(x, y, x + width, y + height, turn));
    }

    void scroll(double x, double y, int steps) {
        for (Wheel wheel : wheels) {
            if (x >= wheel.left() && x < wheel.right() && y >= wheel.top() && y < wheel.bottom()) {
                wheel.turn().accept(steps);
                return;
            }
        }
    }

    /** True if the point belongs to a panel, so the world behind it must not react. */
    boolean covers(double x, double y) {
        return areas.stream().anyMatch(area -> area.contains(x, y));
    }

    boolean click(double x, double y, boolean rightButton) {
        for (int i = spots.size() - 1; i >= 0; i--) {
            Spot spot = spots.get(i);
            Runnable action = rightButton ? spot.onRightClick() : spot.onClick();
            if (spot.contains(x, y) && action != null) {
                action.run();
                return true;
            }
        }
        return covers(x, y);
    }

    boolean over(int x, int y, int width, int height) {
        return mouseX >= x && mouseX < x + width && mouseY >= y && mouseY < y + height;
    }

    void panel(int x, int y, int width, int height) {
        graphics.fill(x, y, x + width, y + height, Theme.PANEL);
        graphics.outline(x, y, width, height, Theme.PANEL_EDGE);
        // A short trace with a node at its end, the one bit of circuitry.
        graphics.fill(x + 1, y + 1, x + 18, y + 2, Theme.ACCENT);
        graphics.fill(x + 18, y, x + 20, y + 3, Theme.ACCENT);
        areas.add(new Spot(x, y, x + width, y + height, null, null));
    }

    void text(String text, int x, int y, int color) {
        graphics.text(font, text, x, y, color, false);
    }

    void text(String text, int x, int y, int color, int maximumWidth) {
        text(fit(text, maximumWidth), x, y, color);
    }

    void rightText(String text, int right, int y, int color) {
        text(text, right - font.width(text), y, color);
    }

    int width(String text) {
        return font.width(text);
    }

    /** Packs hints into as few lines as the room allows. A hint is only broken if it is too long for a line of its own. */
    static List<String> pack(List<String> hints, int room, ToIntFunction<String> width) {
        List<String> lines = new ArrayList<>();
        String line = "";
        for (String hint : hints) {
            if (!line.isEmpty() && width.applyAsInt(line + BETWEEN_HINTS + hint) <= room) {
                line += BETWEEN_HINTS + hint;
                continue;
            }
            if (!line.isEmpty()) {
                lines.add(line);
            }
            line = "";
            for (String word : hint.split(" ")) {
                if (!line.isEmpty() && width.applyAsInt(line + " " + word) > room) {
                    lines.add(line);
                    line = "";
                }
                line = line.isEmpty() ? word : line + " " + word;
            }
        }
        if (!line.isEmpty()) {
            lines.add(line);
        }
        return lines;
    }

    private String fit(String text, int maximumWidth) {
        if (font.width(text) <= maximumWidth) {
            return text;
        }
        return font.plainSubstrByWidth(text, maximumWidth - font.width("...")) + "...";
    }

    /** A one-line button. The key that does the same thing is shown on its right if there is room for both. */
    void button(int x, int y, int width, String label, String key, boolean on, boolean usable, Runnable action) {
        boolean hovered = usable && over(x, y, width, ROW - 1);
        graphics.fill(x, y, x + width, y + ROW - 1, on ? Theme.FIELD_ON : hovered ? Theme.FIELD_HOVER : Theme.FIELD);
        int color = !usable ? Theme.FAINT : on ? Theme.ACCENT : Theme.TEXT;
        int room = width - 8;
        boolean keyFits = !key.isEmpty() && font.width(label) + 4 + font.width(key) <= room;
        text(label, x + 4, y + 2, color, room - (keyFits ? font.width(key) + 4 : 0));
        if (keyFits) {
            rightText(key, x + width - 4, y + 2, usable ? Theme.QUIET : Theme.FAINT);
        }
        if (usable) {
            spots.add(new Spot(x, y, x + width, y + ROW - 1, action, null));
        }
    }

    /** A row of buttons as wide as their labels need, of which one is on. */
    void tabs(int x, int y, int width, List<String> labels, int on, IntConsumer choose) {
        int spare = width - (labels.size() - 1);
        for (String label : labels) {
            spare -= font.width(label);
        }
        for (int i = 0; i < labels.size(); i++) {
            int tabWidth = font.width(labels.get(i)) + spare / labels.size();
            int index = i;
            boolean hovered = over(x, y, tabWidth, ROW - 1);
            graphics.fill(x, y, x + tabWidth, y + ROW - 1, i == on ? Theme.FIELD_ON : hovered ? Theme.FIELD_HOVER : Theme.FIELD);
            text(labels.get(i), x + (tabWidth - font.width(labels.get(i)) + 1) / 2, y + 2, i == on ? Theme.ACCENT : Theme.TEXT);
            spots.add(new Spot(x, y, x + tabWidth, y + ROW - 1, () -> choose.accept(index), null));
            x += tabWidth + 1;
        }
    }

    /** A number with buttons to lower and raise it. */
    void stepper(int x, int y, int width, String label, int value, int minimum, int maximum, IntConsumer change) {
        text(label, x, y + 2, Theme.QUIET);
        int right = x + width;
        sign(right - 13, y, "+", value < maximum, () -> change.accept(value + 1));
        sign(right - 48, y, "-", value > minimum, () -> change.accept(value - 1));
        wheel(x, y, width, ROW, steps -> change.accept(Math.clamp(value - steps, minimum, maximum)));
        String number = Integer.toString(value);
        text(number, right - 24 - font.width(number) / 2, y + 2, Theme.TEXT);
    }

    /** A small button with a single character on it. */
    private void sign(int x, int y, String sign, boolean usable, Runnable action) {
        boolean hovered = usable && over(x, y, 13, ROW - 1);
        graphics.fill(x, y, x + 13, y + ROW - 1, hovered ? Theme.FIELD_HOVER : Theme.FIELD);
        text(sign, x + (14 - font.width(sign)) / 2, y + 2, usable ? Theme.TEXT : Theme.FAINT);
        if (usable) {
            spots.add(new Spot(x, y, x + 13, y + ROW - 1, action, null));
        }
    }

    /** Makes any part of the screen clickable. */
    void spot(int x, int y, int width, int height, Runnable onClick, Runnable onRightClick) {
        spots.add(new Spot(x, y, x + width, y + height, onClick, onRightClick));
    }

    /** The game draws these itself, at its own scale. */
    void tooltip(String text) {
        graphics.setTooltipForNextFrame(font, Component.literal(text), (int) (mouseX * scale), (int) (mouseY * scale));
    }

    GuiGraphicsExtractor graphics() {
        return graphics;
    }
}
