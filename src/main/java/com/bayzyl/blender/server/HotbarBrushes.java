package com.bayzyl.blender.server;

import com.bayzyl.BlockMask;
import com.bayzyl.EraserSettings;
import com.bayzyl.PaintBrushSettings;
import com.bayzyl.PatternBrushMode;
import com.bayzyl.PatternBrushSettings;
import com.bayzyl.ShapeBrushSettings;
import com.bayzyl.SmoothBrushSettings;
import com.bayzyl.TerrainBrushSettings;
import com.bayzyl.ToolManager;
import com.bayzyl.ToolType;
import com.bayzyl.blender.protocol.ServerMessage.Brush;
import com.bayzyl.blender.protocol.ServerMessage.BrushAim;
import com.bayzyl.blender.protocol.ServerMessage.BrushShape;
import com.bayzyl.gen.GenBrushSettings;
import org.bukkit.Material;
import org.bukkit.entity.Player;
import org.bukkit.inventory.ItemStack;

import java.util.ArrayList;
import java.util.List;
import java.util.Locale;

/** Describes the brushes on a hotbar so the mod can mark them and preview the one in hand. */
final class HotbarBrushes {
    private static final int HOTBAR_SLOTS = 9;
    private static final int MAX_NAME = 120;
    // How far each kind of brush looks for its target. These follow BayzylListener and ShapeService.
    private static final int REACH = 64;
    private static final int LONG_REACH = 120;

    private final ToolManager tools;

    HotbarBrushes(ToolManager tools) {
        this.tools = tools;
    }

    List<Brush> read(Player player) {
        List<Brush> brushes = new ArrayList<>();
        for (int slot = 0; slot < HOTBAR_SLOTS; slot++) {
            ItemStack item = player.getInventory().getItem(slot);
            if (item == null || !item.hasItemMeta()) {
                continue;
            }
            Brush brush;
            try {
                brush = describe(slot, item);
            } catch (RuntimeException unreadable) {
                // Anyone in creative mode can hold an item with nonsense in it. It is not a brush.
                brush = null;
            }
            if (brush != null) {
                brushes.add(brush);
            }
        }
        return brushes;
    }

    /** Returns null for ordinary items and for brushes whose saved settings are no longer valid. */
    private Brush describe(int slot, ItemStack item) {
        ToolType type = tools.getToolType(item);
        if (type == null) {
            return null;
        }
        return switch (type) {
            case WAND -> plain(slot, "Wand", "", BrushShape.WAND, BrushAim.TARGET_BLOCK, 0, 0);
            case CLIPBOARD_BRUSH -> plain(slot, "Clipboard", "", BrushShape.CLIPBOARD, BrushAim.AGAINST_FACE, 0, LONG_REACH);
            case SHAPE_BRUSH -> ifSet(tools.readShapeBrushSettings(item), settings -> shape(slot, settings));
            case ERASER -> ifSet(tools.readEraserSettings(item), settings -> eraser(slot, settings));
            case SMOOTH_BRUSH, TERRAIN_BRUSH -> ifSet(tools.readTerrainBrushSettings(item), settings -> terrain(slot, settings));
            case PAINT_BRUSH -> ifSet(tools.readPaintBrushSettings(item), settings -> paint(slot, settings));
            case PATTERN_BRUSH -> ifSet(tools.readPatternBrushSettings(item), settings -> pattern(slot, settings));
            case GEN_BRUSH -> ifSet(tools.readGenBrushSettings(item), settings -> generator(slot, settings));
            case DETAIL_BRUSH -> plain(slot, "Detail brush", "", BrushShape.OTHER, BrushAim.AGAINST_FACE, 0, REACH);
            case STRUCTURE_BRUSH -> plain(slot, "Structure", "", BrushShape.OTHER, BrushAim.TARGET_BLOCK, 0, REACH);
        };
    }

    private static <T> Brush ifSet(T settings, java.util.function.Function<T, Brush> describe) {
        return settings == null ? null : describe.apply(settings);
    }

    static Brush shape(int slot, ShapeBrushSettings settings) {
        BrushAim aim = switch (settings.anchorMode()) {
            case PLAYER -> BrushAim.FEET;
            case EYES -> BrushAim.EYES;
            case TARGET -> BrushAim.TARGET_BLOCK;
            case SELECTION_CENTER -> BrushAim.SELECTION_CENTER;
        };
        String name = settings.type().displayName();
        String material = shorten(settings.distribution().toString());
        // ShapeService makes the same distinction when it builds the shape.
        BlockMask mask = settings.mask();
        boolean mixed = !settings.distribution().isSingleMaterial() || mask != null && mask.getRaw() != null && !mask.getRaw().isBlank();
        boolean masked = mask != null && !mask.isAny();
        return switch (settings.type()) {
            case SPHERE, HSPHERE -> new Brush(slot, name, material,
                    settings.type().hollow() ? BrushShape.HOLLOW_SPHERE : BrushShape.SPHERE, aim,
                    settings.radiusX(), settings.radiusY(), settings.radiusZ(), 0, REACH, mixed, masked);
            case CYL, HCYL -> new Brush(slot, name, material,
                    settings.type().hollow() ? BrushShape.HOLLOW_CYLINDER : BrushShape.CYLINDER, aim,
                    settings.radiusX(), 0, settings.radiusZ(), settings.height(), REACH, mixed, masked);
            case PYRAMID, HPYRAMID -> new Brush(slot, name, material,
                    settings.type().hollow() ? BrushShape.HOLLOW_PYRAMID : BrushShape.PYRAMID, aim,
                    settings.size(), settings.size(), settings.size(), 0, REACH, mixed, masked);
        };
    }

    static Brush eraser(int slot, EraserSettings settings) {
        return plain(slot, "Eraser", "", BrushShape.BALL, BrushAim.FIRST_NOT_AIR, settings.getRadius(), LONG_REACH);
    }

    static Brush terrain(int slot, TerrainBrushSettings settings) {
        BrushShape shape = switch (settings.type()) {
            case RAISE, LOWER, FLATTEN -> BrushShape.DISC;
            default -> BrushShape.BALL;
        };
        return plain(slot, settings.type().displayName(), "", shape, BrushAim.FIRST_NOT_AIR, settings.radius(), LONG_REACH);
    }

    static Brush paint(int slot, PaintBrushSettings settings) {
        return plain(slot, "Paint", nameOf(settings.material()), BrushShape.DISC, BrushAim.TARGET_BLOCK, settings.size(), REACH);
    }

    static Brush pattern(int slot, PatternBrushSettings settings) {
        boolean flat = settings.mode() == PatternBrushMode.SURFACE || settings.mode() == PatternBrushMode.VEGETATION;
        return plain(slot, settings.mode().displayName(), nameOf(settings.to()), flat ? BrushShape.DISC : BrushShape.BALL,
                BrushAim.TARGET_BLOCK, settings.size(), REACH);
    }

    private static Brush generator(int slot, GenBrushSettings settings) {
        return plain(slot, shorten(settings.type().displayName()), "", BrushShape.OTHER, BrushAim.TARGET_BLOCK,
                settings.radius(), REACH);
    }

    private static Brush plain(int slot, String name, String material, BrushShape shape, BrushAim aim, int radius, int reach) {
        return new Brush(slot, name, material, shape, aim, radius, radius, radius, 0, reach, false, false);
    }

    private static String nameOf(Material material) {
        return material == null ? "" : material.name().toLowerCase(Locale.ROOT);
    }

    private static String shorten(String text) {
        return text.length() <= MAX_NAME ? text : text.substring(0, MAX_NAME);
    }
}
