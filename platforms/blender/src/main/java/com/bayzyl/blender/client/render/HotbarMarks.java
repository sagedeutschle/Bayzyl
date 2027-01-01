package com.bayzyl.blender.client.render;

import com.bayzyl.blender.client.link.ServerSession;
import com.bayzyl.blender.client.view.Theme;
import com.bayzyl.blender.protocol.ServerMessage.Brush;
import net.minecraft.client.DeltaTracker;
import net.minecraft.client.Minecraft;
import net.minecraft.client.gui.Font;
import net.minecraft.client.gui.GuiGraphicsExtractor;

/** Marks brushes on the hotbar with their shape and size, so nine identical items can be told apart. */
public final class HotbarMarks {
    private static final int SLOT = 20;
    private static final int GLYPH = 5;

    private final ServerSession session;

    public HotbarMarks(ServerSession session) {
        this.session = session;
    }

    public void draw(GuiGraphicsExtractor graphics, DeltaTracker ignored) {
        Minecraft minecraft = Minecraft.getInstance();
        if (minecraft.player == null || minecraft.player.isSpectator()) {
            return;
        }
        for (Brush brush : session.brushes()) {
            int x = graphics.guiWidth() / 2 - 90 + brush.slot() * SLOT + 2;
            int y = graphics.guiHeight() - 19;
            drawMark(graphics, minecraft.font, brush, x, y);
        }
    }

    private static void drawMark(GuiGraphicsExtractor graphics, Font font, Brush brush, int x, int y) {
        int size = Math.max(brush.radiusX(), brush.radiusZ());
        String label = size > 0 ? Integer.toString(size) : "";
        int width = GLYPH + 2 + (label.isEmpty() ? 0 : font.width(label) / 2 + 1);
        graphics.fill(x - 1, y - 1, x - 1 + width, y + GLYPH + 1, Theme.PANEL);
        drawGlyph(graphics, brush, x, y);
        if (!label.isEmpty()) {
            graphics.pose().pushMatrix();
            graphics.pose().translate(x + GLYPH + 1, y + 0.5f);
            graphics.pose().scale(0.5f, 0.5f);
            graphics.text(font, label, 0, 1, Theme.TEXT, false);
            graphics.pose().popMatrix();
        }
    }

    /** Five by five pixels: enough to tell round from square from pointed, and full from hollow. */
    private static void drawGlyph(GuiGraphicsExtractor graphics, Brush brush, int x, int y) {
        String[] rows = switch (brush.shape()) {
            case SPHERE, BALL -> new String[]{" ### ", "#####", "#####", "#####", " ### "};
            case HOLLOW_SPHERE -> new String[]{" ### ", "#   #", "#   #", "#   #", " ### "};
            case CYLINDER -> new String[]{"#####", "#####", "#####", "#####", "#####"};
            case HOLLOW_CYLINDER -> new String[]{"#####", "#   #", "#   #", "#   #", "#####"};
            case PYRAMID -> new String[]{"  #  ", "  #  ", " ### ", " ### ", "#####"};
            case HOLLOW_PYRAMID -> new String[]{"  #  ", "  #  ", " # # ", " # # ", "#####"};
            case DISC -> new String[]{"     ", " ### ", "#####", " ### ", "     "};
            case CLIPBOARD -> new String[]{"  ###", "# # #", "# ###", "#    ", "###  "};
            case WAND -> new String[]{"##   ", "#    ", "     ", "    #", "   ##"};
            case OTHER -> new String[]{"  #  ", " # # ", "#   #", " # # ", "  #  "};
        };
        for (int row = 0; row < GLYPH; row++) {
            for (int column = 0; column < GLYPH; column++) {
                if (rows[row].charAt(column) == '#') {
                    graphics.fill(x + column, y + row, x + column + 1, y + row + 1, Theme.ACCENT);
                }
            }
        }
    }
}
