package com.bayzyl.fabric;

import com.mojang.brigadier.exceptions.CommandSyntaxException;
import net.minecraft.core.BlockPos;
import net.minecraft.resources.ResourceKey;
import net.minecraft.server.level.ServerLevel;
import net.minecraft.world.level.Level;
import net.minecraft.world.level.block.Block;
import net.minecraft.world.level.block.Blocks;
import net.minecraft.world.level.block.state.BlockState;
import net.minecraft.world.level.block.state.properties.BlockStateProperties;

import java.util.ArrayDeque;
import java.util.ArrayList;
import java.util.List;
import java.util.function.Predicate;

import static com.bayzyl.fabric.Region.error;

final class BuilderSession {
    static final int MAX_EDIT = 8192;
    private static final int CONFIRM_AT = 1024;
    private static final int HISTORY_DEPTH = 8;
    private ResourceKey<Level> selectionWorld;
    private BlockPos first, second;
    private Clipboard clipboard;
    private final ArrayDeque<Action> undo = new ArrayDeque<>(), redo = new ArrayDeque<>();
    AuditCommands.Results audit;

    private record Cell(BlockPos offset, BlockImage image) {}
    private record Clipboard(BlockPos size, List<Cell> cells) {}
    record Change(BlockPos pos, BlockImage before, BlockImage after) {}
    private record Action(ResourceKey<Level> world, List<Change> changes, boolean repeaterRepair) {}

    void corner(ServerLevel level, int index, BlockPos pos) {
        if (selectionWorld != level.dimension()) {
            first = second = null;
            selectionWorld = level.dimension();
        }
        if (index == 1) first = pos.immutable(); else second = pos.immutable();
        audit = null;
    }

    Region selection(ServerLevel level) throws CommandSyntaxException {
        if (selectionWorld != level.dimension() || first == null || second == null) {
            throw error("Set both corners in this dimension with /pos1 and /pos2, or use /wand.");
        }
        return Region.between(first, second);
    }

    BlockPos corner(ServerLevel level, boolean primary) throws CommandSyntaxException {
        selection(level);
        return primary ? first : second;
    }

    int applyPlan(ServerLevel level, List<Change> changes) throws CommandSyntaxException {
        if (changes.size() > MAX_EDIT) throw error("The plan is too large.");
        long bytes = 0;
        for (Change change : changes) bytes = addData(addData(bytes, change.before()), change.after());
        return apply(level, changes, false);
    }

    private static void checkEdit(ServerLevel level, Region region, boolean confirm) throws CommandSyntaxException {
        region.requireAvailable(level, MAX_EDIT);
        if (!confirm && region.volume() > CONFIRM_AT) {
            throw error("This area contains " + region.volume() + " blocks. Repeat the command with confirm.");
        }
    }

    private static long addData(long bytes, BlockImage image) throws CommandSyntaxException {
        bytes += image.bytes();
        if (bytes > 4L * 1024 * 1024) throw error("This edit contains over 4 MiB of block-entity data. Select a smaller area.");
        return bytes;
    }

    enum Shape { SOLID, WALLS, OUTLINE, ELLIPSOID }
    int fill(ServerLevel level, Placement to, Shape shape, Predicate<BlockPos> match, boolean confirm)
            throws CommandSyntaxException {
        Region area = selection(level);
        return paint(level, area, to, pos -> insideShape(shape, area, pos), match, confirm);
    }

    int paint(ServerLevel level, Region area, Placement to, Predicate<BlockPos> includes, Predicate<BlockPos> match,
              boolean confirm) throws CommandSyntaxException {
        checkEdit(level, area, confirm);
        long bytes = 0;
        var changes = new ArrayList<Change>();
        for (BlockPos pos : area.blocks()) {
            if (!includes.test(pos)) continue;
            BlockState before = level.getBlockState(pos);
            if ((before == to.state() && to.supplied() == null) || !match.test(pos)) continue;
            BlockImage original = BlockImage.read(level, pos);
            BlockImage replacement = to.at(level, pos, original);
            if (original.equals(replacement)) continue;
            bytes = addData(addData(bytes, original), replacement);
            changes.add(new Change(pos.immutable(), original, replacement));
        }
        return apply(level, changes, false);
    }

    private static boolean insideShape(Shape shape, Region area, BlockPos pos) {
        BlockPos min = area.min(), max = area.max();
        boolean edgeX = pos.getX() == min.getX() || pos.getX() == max.getX();
        boolean edgeZ = pos.getZ() == min.getZ() || pos.getZ() == max.getZ();
        return switch (shape) {
            case SOLID -> true;
            case WALLS -> edgeX || edgeZ;
            case OUTLINE -> edgeX || edgeZ || pos.getY() == min.getY() || pos.getY() == max.getY();
            case ELLIPSOID -> {
                double x = (2.0 * pos.getX() - min.getX() - max.getX()) / (1.0 + max.getX() - min.getX());
                double y = (2.0 * pos.getY() - min.getY() - max.getY()) / (1.0 + max.getY() - min.getY());
                double z = (2.0 * pos.getZ() - min.getZ() - max.getZ()) / (1.0 + max.getZ() - min.getZ());
                yield x*x + y*y + z*z <= 1.0;
            }
        };
    }

    int copy(ServerLevel level, boolean cut, boolean confirm) throws CommandSyntaxException {
        Region area = selection(level);
        if (cut) checkEdit(level, area, confirm); else area.requireAvailable(level, MAX_EDIT);
        long bytes = 0;
        var air = new BlockImage(Blocks.AIR.defaultBlockState(), null);
        var cells = new ArrayList<Cell>();
        var changes = new ArrayList<Change>();
        for (BlockPos pos : area.blocks()) {
            BlockImage image = BlockImage.read(level, pos);
            bytes = addData(bytes, image);
            cells.add(new Cell(pos.subtract(area.min()), image));
            if (cut && !image.state().isAir()) changes.add(new Change(pos.immutable(), image, air));
        }
        if (cut) apply(level, changes, false);
        clipboard = new Clipboard(area.max().subtract(area.min()), cells);
        return cells.size();
    }

    int paste(ServerLevel level, BlockPos anchor, boolean confirm) throws CommandSyntaxException {
        if (clipboard == null) throw error("Copy a selection with /copy first.");
        checkEdit(level, Region.between(anchor, anchor.offset(clipboard.size)), confirm);
        var changes = new ArrayList<Change>();
        long bytes = 0;
        for (Cell cell : clipboard.cells) {
            BlockPos target = anchor.offset(cell.offset);
            BlockImage before = BlockImage.read(level, target);
            if (before.equals(cell.image)) continue;
            bytes = addData(addData(bytes, before), cell.image);
            changes.add(new Change(target, before, cell.image));
        }
        return apply(level, changes, false);
    }

    int repair(ServerLevel level, BlockPos pos, BlockState before) throws CommandSyntaxException {
        var facing = BlockStateProperties.HORIZONTAL_FACING;
        BlockState after = before.setValue(facing, before.getValue(facing).getOpposite());
        return apply(level, List.of(new Change(pos, new BlockImage(before, null), new BlockImage(after, null))), true);
    }

    private int apply(ServerLevel level, List<Change> changes, boolean repair) throws CommandSyntaxException {
        if (changes.isEmpty()) return 0;
        writeAll(level, changes, true, repair);
        undo.addLast(new Action(level.dimension(), List.copyOf(changes), repair));
        if (undo.size() > HISTORY_DEPTH) undo.removeFirst();
        redo.clear();
        return changes.size();
    }

    private static void writeAll(ServerLevel level, List<Change> changes, boolean forward, boolean repair) throws CommandSyntaxException {
        int index = 0;
        try {
            for (; index < changes.size(); index++) {
                Change change = changes.get(index);
                (forward ? change.after : change.before).write(level, change.pos, repair);
            }
        } catch (RuntimeException | CommandSyntaxException failure) {
            // The failing position may have changed state before its block entity refused the payload.
            for (int i = index; i >= 0; i--) {
                Change change = changes.get(i);
                (forward ? change.before : change.after).write(level, change.pos, repair);
            }
            throw failure;
        }
    }

    int replay(ServerLevel level, boolean forward) throws CommandSyntaxException {
        var from = forward ? redo : undo;
        var to = forward ? undo : redo;
        Action action = from.peekLast();
        if (action == null) throw error(forward ? "Nothing to redo." : "Nothing to undo.");
        if (action.world != level.dimension()) throw error("Return to the dimension where you made that edit.");
        for (Change change : action.changes) {
            if (!level.hasChunkAt(change.pos)) throw error("Load the edited area before changing its history.");
            BlockImage actual = BlockImage.read(level, change.pos);
            BlockImage saved = forward ? change.before : change.after;
            BlockState now = actual.state(), expected = saved.state();
            if (action.repeaterRepair && now.is(Blocks.REPEATER)) {
                // Redstone ticks can change power and lock flags without an intervening edit.
                expected = expected.setValue(BlockStateProperties.POWERED, now.getValue(BlockStateProperties.POWERED))
                        .setValue(BlockStateProperties.LOCKED, now.getValue(BlockStateProperties.LOCKED));
            }
            if (now != expected || !java.util.Objects.equals(actual.data(), saved.data())) throw error("A block has changed at " + change.pos.toShortString() + ". History was left intact.");
        }
        List<Change> ordered = forward ? action.changes : action.changes.reversed();
        writeAll(level, ordered, forward, action.repeaterRepair);
        from.removeLast();
        to.addLast(action);
        return action.changes.size();
    }
}
