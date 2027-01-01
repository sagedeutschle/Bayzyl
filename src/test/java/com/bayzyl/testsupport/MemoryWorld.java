package com.bayzyl.testsupport;

import org.bukkit.Chunk;
import org.bukkit.Location;
import org.bukkit.Material;
import org.bukkit.World;
import org.bukkit.block.Block;
import org.bukkit.block.BlockFace;
import org.bukkit.block.BlockState;
import org.bukkit.block.Container;
import org.bukkit.block.data.BlockData;
import org.bukkit.entity.ArmorStand;
import org.bukkit.entity.Entity;
import org.bukkit.entity.EntitySnapshot;
import org.bukkit.entity.LeashHitch;
import org.bukkit.entity.minecart.StorageMinecart;
import org.bukkit.inventory.ItemStack;

import java.lang.reflect.InvocationHandler;
import java.lang.reflect.Proxy;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Set;
import java.util.TreeMap;
import java.util.UUID;

/**
 * A world that exists only in memory: a map from position to block state text, plus the text inside containers and a
 * few kinds of entities. Enough of Bukkit is answered for edit code to run against it, and anything else fails loudly.
 *
 * <p>Some habits of real servers matter to edits and are kept: replacing a container or removing a chest minecart
 * scatters what is in it, a chest that replaces a chest keeps what was in there, and entities can only be found in
 * chunks that are loaded.
 */
public final class MemoryWorld {
    public static final int MIN_Y = -64;
    public static final int MAX_Y = 320;
    private static final String AIR = "minecraft:air";

    private final Map<List<Integer>, String> blocks = new HashMap<>();
    private final Map<List<Integer>, String> contents = new HashMap<>();
    private final Map<String, BlockData> states = new HashMap<>();
    private final List<String> scattered = new ArrayList<>();
    private final List<String> dropped = new ArrayList<>();
    private final Map<UUID, MemoryEntity> entities = new LinkedHashMap<>();
    private final Set<List<Integer>> unloaded = new HashSet<>();
    private final Set<String> refused = new HashSet<>();
    private final World world;
    private int writes;
    private int writesLeft = Integer.MAX_VALUE;
    private boolean contentsFail;

    public MemoryWorld() {
        world = proxy(World.class, (self, method, args) -> switch (method.getName()) {
            case "getBlockAt" -> args.length == 1
                    ? block(((Location) args[0]).getBlockX(), ((Location) args[0]).getBlockY(), ((Location) args[0]).getBlockZ())
                    : block((int) args[0], (int) args[1], (int) args[2]);
            case "getMinHeight" -> MIN_Y;
            case "getMaxHeight" -> MAX_Y;
            case "isChunkLoaded" -> !unloaded.contains(List.of((int) args[0], (int) args[1]));
            case "getChunkAt" -> {
                unloaded.remove(List.of((int) args[0], (int) args[1]));
                yield chunk((int) args[0], (int) args[1]);
            }
            case "getEntities" -> entities.values().stream().filter(entity -> !unloaded.contains(entity.chunk()))
                    .map(entity -> entity.live).toList();
            case "getName" -> "memory";
            case "dropItemNaturally" -> {
                dropped.add(args[1].toString());
                yield null;
            }
            default -> basics(self, method.getName(), args, "MemoryWorld");
        });
    }

    public World world() {
        return world;
    }

    /** How many blocks have been written since the start. */
    public int writes() {
        return writes;
    }

    /** Makes every write after the next {@code count} throw, as a corrupt chunk might. */
    public World brokenAfter(int count) {
        writesLeft = count;
        return world;
    }

    /** Makes every attempt to fill a container throw. */
    public void breakContents() {
        contentsFail = true;
    }

    public void repair() {
        writesLeft = Integer.MAX_VALUE;
        contentsFail = false;
    }

    public void set(int x, int y, int z, String state) {
        blocks.put(List.of(x, y, z), state);
    }

    /** Puts a container holding the given text at a position. */
    public void setContainer(int x, int y, int z, String state, String inside) {
        set(x, y, z, state);
        contents.put(List.of(x, y, z), inside);
    }

    public String get(int x, int y, int z) {
        return blocks.getOrDefault(List.of(x, y, z), AIR);
    }

    public String inside(int x, int y, int z) {
        return contents.get(List.of(x, y, z));
    }

    /** What fell out of containers when they were replaced. */
    public List<String> scattered() {
        return scattered;
    }

    /** What the plugin itself has dropped, such as items it found in a place it had to clear. */
    public List<String> dropped() {
        return dropped;
    }

    /** Lets a chunk go to sleep. Its entities cannot be found until something loads it again. */
    public void unload(int chunkX, int chunkZ) {
        unloaded.add(List.of(chunkX, chunkZ));
    }

    public void addArmorStand(String name, double x, double y, double z) {
        new MemoryEntity(ArmorStand.class, name, new Location(world, x, y, z));
    }

    /** A minecart with a chest. */
    public void addMinecart(String name, double x, double y, double z, ItemStack... items) {
        new MemoryEntity(StorageMinecart.class, name, new Location(world, x, y, z)).items.addAll(List.of(items));
    }

    /** Somebody opens a minecart and puts something in. */
    public void putInMinecart(String name, ItemStack item) {
        find(name).items.add(item);
    }

    public List<String> insideMinecart(String name) {
        return find(name).items.stream().map(Object::toString).toList();
    }

    /** A lead tied to a fence. Real servers cannot take a snapshot of one either. */
    public void addLeashKnot(int x, int y, int z) {
        new MemoryEntity(LeashHitch.class, "knot", new Location(world, x, y, z));
    }

    /** The names and places of all entities, in loaded chunks or not. */
    public List<String> entities() {
        return entities.values().stream().map(MemoryEntity::toString).sorted().toList();
    }

    /** What {@code Bukkit.getEntity} would find, or null. */
    public Entity entity(UUID id) {
        MemoryEntity found = entities.get(id);
        return found == null ? null : found.live;
    }

    /** Makes the named entity impossible to put down again. */
    public void refuseToSpawn(String name) {
        refused.add(name);
    }

    private final class MemoryEntity {
        private final UUID id = UUID.randomUUID();
        private final String name;
        private final Location at;
        private final Entity live;
        private final List<UUID> riders = new ArrayList<>();
        private final List<ItemStack> items = new ArrayList<>();

        MemoryEntity(Class<? extends Entity> kind, String name, Location at) {
            this.name = name;
            this.at = at;
            this.live = proxy(kind, (self, method, args) -> switch (method.getName()) {
                case "getUniqueId" -> id;
                case "getLocation" -> at.clone();
                case "createSnapshot" -> kind == LeashHitch.class ? null : snapshot(kind, name, riders.stream()
                        .map(entities::get).filter(Objects::nonNull).toList(), MemoryItem.copy(items));
                case "getWorld" -> world;
                case "getInventory" -> MemoryItem.inventory(items);
                case "getLootTable" -> null;
                case "getFacing", "getAttachedFace" -> BlockFace.SELF;
                case "setRotation" -> null;
                case "getPassengers" -> riders.stream().map(rider -> entities.get(rider)).filter(Objects::nonNull)
                        .map(rider -> rider.live).toList();
                case "eject" -> {
                    List.copyOf(riders).forEach(this::dismount);
                    yield true;
                }
                case "remove" -> {
                    List.copyOf(riders).forEach(this::dismount);
                    items.forEach(item -> scattered.add(item.toString()));
                    entities.remove(id);
                    yield null;
                }
                default -> basics(self, method.getName(), args, name);
            });
            entities.put(id, this);
        }

        /** The server sets a rider down where it finds room, which can be outside the build. */
        private void dismount(UUID rider) {
            riders.remove(rider);
            MemoryEntity gone = entities.get(rider);
            if (gone != null) {
                gone.at.add(0, 0, 20);
            }
        }

        List<Integer> chunk() {
            return List.of(at.getBlockX() >> 4, at.getBlockZ() >> 4);
        }

        @Override
        public String toString() {
            return name + " " + at.getX() + " " + at.getY() + " " + at.getZ();
        }
    }

    /** Seats one entity on another. A snapshot of the lower one includes the rider, as on a real server. */
    public void seat(String rider, String vehicle) {
        find(vehicle).riders.add(find(rider).id);
    }

    public List<String> ridersOf(String vehicle) {
        return find(vehicle).riders.stream().map(entities::get).filter(Objects::nonNull).map(entity -> entity.name).toList();
    }

    private MemoryEntity find(String name) {
        return entities.values().stream().filter(entity -> entity.name.equals(name)).findFirst().orElseThrow();
    }

    private EntitySnapshot snapshot(Class<? extends Entity> kind, String name, List<MemoryEntity> riders,
                                    List<ItemStack> items) {
        return proxy(EntitySnapshot.class, (self, method, args) -> switch (method.getName()) {
            case "createEntity" -> {
                if (args[0] instanceof World) {
                    // Only to look at. It never enters the world.
                    MemoryEntity recorded = new MemoryEntity(kind, name, new Location(world, 0, 0, 0));
                    entities.remove(recorded.id);
                    recorded.items.addAll(MemoryItem.copy(items));
                    yield recorded.live;
                }
                if (refused.contains(name)) {
                    throw new IllegalArgumentException("There is no room for " + name);
                }
                Location at = ((Location) args[0]).clone();
                MemoryEntity put = new MemoryEntity(kind, name, at);
                put.items.addAll(MemoryItem.copy(items));
                riders.forEach(rider -> put.riders.add(new MemoryEntity(ArmorStand.class, rider.name, at.clone()).id));
                yield put.live;
            }
            default -> basics(self, method.getName(), args, "snapshot of " + name);
        });
    }

    /** Everything that is not air, with container contents, in a comparable form. */
    public Map<String, String> snapshot() {
        Map<String, String> all = new TreeMap<>();
        blocks.forEach((at, state) -> {
            if (!state.equals(AIR)) {
                String inside = contents.get(at);
                all.put(at.toString(), inside == null ? state : state + " holding " + inside);
            }
        });
        return all;
    }

    public BlockData data(String state) {
        return states.computeIfAbsent(state, text -> proxy(BlockData.class, (self, method, args) -> switch (method.getName()) {
            case "getAsString" -> text;
            case "getMaterial" -> material(text);
            case "clone" -> self;
            case "matches", "equals" -> self == args[0];
            case "createBlockState" -> state(List.of(0, 0, 0), text, null);
            default -> basics(self, method.getName(), args, text);
        }));
    }

    private static Material material(String state) {
        String name = state.substring("minecraft:".length()).replaceAll("\\[.*", "");
        return Material.valueOf(name.toUpperCase(java.util.Locale.ROOT));
    }

    private static boolean holdsThings(String state) {
        return state.startsWith("minecraft:chest") || state.startsWith("minecraft:barrel");
    }

    private Block block(int x, int y, int z) {
        List<Integer> at = List.of(x, y, z);
        return proxy(Block.class, (self, method, args) -> switch (method.getName()) {
            case "getBlockData" -> data(get(x, y, z));
            case "getType" -> material(get(x, y, z));
            case "isEmpty" -> get(x, y, z).equals(AIR);
            case "getLocation" -> new Location(world, x, y, z);
            case "getX" -> x;
            case "getY" -> y;
            case "getZ" -> z;
            case "getState" -> state(at, get(x, y, z), contents.get(at));
            case "setBlockData" -> {
                if (writesLeft-- <= 0) {
                    throw new IllegalStateException("The chunk is damaged");
                }
                String next = ((BlockData) args[0]).getAsString();
                if (!holdsThings(next) || !next.replaceAll("\\[.*", "").equals(get(x, y, z).replaceAll("\\[.*", ""))) {
                    String inside = contents.remove(at);
                    if (inside != null) {
                        scattered.add(inside);
                    }
                }
                blocks.put(at, next);
                writes++;
                yield null;
            }
            default -> basics(self, method.getName(), args, "block at " + at);
        });
    }

    private BlockState state(List<Integer> at, String text, String inside) {
        String[] current = {text};
        Class<? extends BlockState> kind = holdsThings(text) ? Container.class : BlockState.class;
        return proxy(kind, (self, method, args) -> switch (method.getName()) {
            case "getX" -> at.get(0);
            case "getY" -> at.get(1);
            case "getZ" -> at.get(2);
            case "getLocation" -> new Location(world, at.get(0), at.get(1), at.get(2));
            case "getBlockData" -> data(current[0]);
            case "getType" -> material(current[0]);
            case "getInventory" -> inside == null ? MemoryItem.inventory() : MemoryItem.inventory(MemoryItem.stack(inside, 1));
            case "copy" -> {
                Location to = args == null || args.length == 0 ? null : (Location) args[0];
                yield state(to == null ? at : List.of(to.getBlockX(), to.getBlockY(), to.getBlockZ()), current[0], inside);
            }
            case "setBlockData" -> {
                current[0] = ((BlockData) args[0]).getAsString();
                yield null;
            }
            case "update" -> {
                if (contentsFail && inside != null) {
                    throw new IllegalStateException("The contents are damaged");
                }
                if (inside != null && !holdsThings(current[0])) {
                    throw new IllegalStateException(current[0] + " cannot hold " + inside);
                }
                blocks.put(at, current[0]);
                if (inside == null) {
                    contents.remove(at);
                } else {
                    contents.put(at, inside);
                }
                yield true;
            }
            default -> basics(self, method.getName(), args, "state at " + at);
        });
    }

    private Chunk chunk(int chunkX, int chunkZ) {
        return proxy(Chunk.class, (self, method, args) -> switch (method.getName()) {
            case "getTileEntities" -> {
                List<BlockState> found = new ArrayList<>();
                new HashMap<>(blocks).forEach((at, state) -> {
                    if (holdsThings(state) && at.get(0) >> 4 == chunkX && at.get(2) >> 4 == chunkZ) {
                        found.add(state(at, state, contents.get(at)));
                    }
                });
                yield found.toArray(BlockState[]::new);
            }
            case "getX" -> chunkX;
            case "getZ" -> chunkZ;
            case "getEntities" -> entities.values().stream().filter(entity -> entity.chunk().equals(List.of(chunkX, chunkZ)))
                    .map(entity -> entity.live).toArray(Entity[]::new);
            default -> basics(self, method.getName(), args, "chunk " + chunkX + "," + chunkZ);
        });
    }

    private static Object basics(Object self, String method, Object[] args, String description) {
        return switch (method) {
            case "equals" -> self == args[0];
            case "hashCode" -> System.identityHashCode(self);
            case "toString" -> description;
            default -> throw new UnsupportedOperationException(description + " does not answer " + method);
        };
    }

    private static <T> T proxy(Class<T> type, InvocationHandler handler) {
        return Objects.requireNonNull(type.cast(Proxy.newProxyInstance(type.getClassLoader(), new Class<?>[]{type}, handler)));
    }
}
