package com.bayzyl.builder.road;

import com.bayzyl.*;
import com.bayzyl.planning.BuildPlan;
import com.bayzyl.planning.BuildPlan.*;
import com.bayzyl.planning.PlanningSession;

import org.bukkit.*;
import org.bukkit.block.Block;
import org.bukkit.block.BlockFace;
import org.bukkit.block.BlockSupport;
import org.bukkit.block.TileState;
import org.bukkit.block.data.BlockData;
import org.bukkit.entity.Player;

import java.util.*;

public final class RoadTools {
    private static final Map<Player, PlanningSession> SESSIONS = new WeakHashMap<>();

    private RoadTools() {}

    public static boolean run(
            String name,
            Player player,
            Selection selection,
            HistoryService history,
            BlockMask mask,
            String[] args) {
        try {
            var session = SESSIONS.computeIfAbsent(player, ignored -> new PlanningSession());
            var view = new View(player, selection, history, mask);
            session.run(name, view, args).forEach(line -> ChatOutput.send(player, line));
        } catch (IllegalArgumentException failure) {
            ChatOutput.error(player, failure.getMessage());
        }
        return true;
    }

    public static List<String> suggest(String name, String[] args) {
        return PlanningSession.suggestions(name, args, SuggestionUtil::blockSuggestions);
    }

    private static final class View implements PlanningSession.Context {
        private final Player player;
        private final org.bukkit.World world;
        private final Selection selection;
        private final HistoryService history;
        private final BlockMask mask;
        private final Map<String, BlockData> states = new HashMap<>();
        private final Map<String, Boolean> entities = new HashMap<>();

        View(Player p, Selection s, HistoryService h, BlockMask m) {
            player = p;
            world = p.getWorld();
            selection = s;
            history = h;
            mask = m;
        }

        public String dimension() {
            return world.getUID().toString();
        }

        private Pos corner(boolean first) {
            if (selection == null
                    || !selection.isComplete()
                    || !world.equals(selection.getPos1().getWorld())) {
                throw new IllegalArgumentException("Mark /pos1 and /pos2 in this world.");
            }
            Location l = first ? selection.getPos1() : selection.getPos2();
            return new Pos(l.getBlockX(), l.getBlockY(), l.getBlockZ());
        }

        public Pos first() {
            return corner(true);
        }

        public Pos second() {
            return corner(false);
        }

        private void checkColumn(int x, int z) {
            if (!world.isChunkLoaded(x >> 4, z >> 4)
                    || !world.getWorldBorder()
                            .isInside(
                                    new Location(world, x + 0.5, world.getMinHeight(), z + 0.5))) {
                throw new IllegalArgumentException(
                        "Load the area inside the world border at " + x + " " + z + ".");
            }
        }

        private Block block(Pos pos) {
            checkColumn(pos.x(), pos.z());
            if (pos.y() < world.getMinHeight() || pos.y() >= world.getMaxHeight())
                throw new IllegalArgumentException("Outside the build height at " + pos + ".");
            return world.getBlockAt(pos.x(), pos.y(), pos.z());
        }

        private BlockData data(String state) {
            return states.computeIfAbsent(state, Bukkit::createBlockData);
        }

        public String read(Pos pos) {
            return block(pos).getBlockData().getAsString();
        }

        public int ground(int x, int z) {
            checkColumn(x, z);
            return world.getHighestBlockYAt(x, z, HeightMap.WORLD_SURFACE);
        }

        public String defaultState(String id) {
            Material mat = EditUtil.parseBlock(id);
            return mat == null ? null : data(id).getAsString();
        }

        public String parse(String state) {
            return data(state).getAsString();
        }

        public boolean entity(String state) {
            return entities.computeIfAbsent(
                    BuildPlan.id(state), k -> data(k).createBlockState() instanceof TileState);
        }

        public boolean foundation(String state) {
            BlockData block = data(state);
            for (BlockFace face :
                    List.of(
                            BlockFace.UP,
                            BlockFace.DOWN,
                            BlockFace.WEST,
                            BlockFace.EAST,
                            BlockFace.NORTH,
                            BlockFace.SOUTH)) {
                if (!block.isFaceSturdy(face, BlockSupport.FULL)) return false;
            }
            return true;
        }

        public boolean writable(Pos pos, String before) {
            Material m = data(before).getMaterial();
            return m.getHardness() >= 0 && (mask == null || mask.matches(m));
        }

        public void show(Edit edit) {
            int color =
                    switch (edit.kind()) {
                        case SURFACE -> 0xeeeeee;
                        case CUT -> 0xf54c49;
                        case FILL -> 0x42ca76;
                        case WALL -> 0xf4ab2b;
                        case REFIT -> 0x53c8e4;
                    };
            Pos p = edit.pos();
            player.spawnParticle(
                    Particle.DUST,
                    p.x() + 0.5,
                    p.y() + 0.85,
                    p.z() + 0.5,
                    3,
                    0.15,
                    0.15,
                    0.15,
                    0,
                    new Particle.DustOptions(Color.fromRGB(color), 1.5f));
        }

        public void apply(BuildPlan plan) {
            if (history.hasAsyncHistoryTask(player.getUniqueId()))
                throw new IllegalArgumentException("Wait for the current undo or redo to finish.");
            var changes = new ArrayList<BlockChange>();
            for (Edit e : plan.edits()) {
                Block b = block(e.pos());
                changes.add(new BlockChange(b.getLocation(), data(e.before()), data(e.after())));
            }
            int written = 0;
            try {
                for (BlockChange change : changes) {
                    change.restore(change.getAfter());
                    written++;
                }
            } catch (RuntimeException failure) {
                for (int i = written - 1; i >= 0; i--) {
                    var c = changes.get(i);
                    c.restore(c.getBefore());
                }
                throw failure;
            }
            if (!changes.isEmpty()) history.record(player.getUniqueId(), changes);
        }
    }
}
