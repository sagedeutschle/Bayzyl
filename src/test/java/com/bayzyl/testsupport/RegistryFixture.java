package com.bayzyl.testsupport;

import io.papermc.paper.registry.RegistryAccess;
import io.papermc.paper.registry.RegistryKey;
import net.kyori.adventure.key.Key;
import org.bukkit.Art;
import org.bukkit.Keyed;
import org.bukkit.NamespacedKey;
import org.bukkit.Registry;
import org.bukkit.block.Biome;
import org.bukkit.block.BlockType;

import java.lang.reflect.Proxy;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;

/** Minimal registry service for API-only tests; unexpected registry requests fail visibly. */
public final class RegistryFixture implements RegistryAccess {
    private final Map<String, Biome> biomes = new ConcurrentHashMap<>();
    private final Map<String, Art> paintings = new ConcurrentHashMap<>();
    private final Map<String, BlockType> blocks = new ConcurrentHashMap<>();
    private Registry<Biome> biomeRegistry;
    private Registry<Art> paintingRegistry;
    private Registry<BlockType> blockRegistry;
    private Registry<Keyed> emptyRegistry;

    @Override
    @SuppressWarnings("unchecked")
    public <T extends Keyed> Registry<T> getRegistry(Class<T> type) {
        if (type == Biome.class) return (Registry<T>) biomes();
        if (type == Art.class) return (Registry<T>) paintings();
        if (type == BlockType.class) return (Registry<T>) blocks();
        return (Registry<T>) empty();
    }

    @Override
    @SuppressWarnings("unchecked")
    public <T extends Keyed> Registry<T> getRegistry(RegistryKey<T> key) {
        if (key == RegistryKey.BIOME) return (Registry<T>) biomes();
        if (key == RegistryKey.PAINTING_VARIANT) return (Registry<T>) paintings();
        if (key == RegistryKey.BLOCK) return (Registry<T>) blocks();
        // Registry's own static initializer asks for every built-in registry. Return an empty
        // registry there; any attempted lookup still fails instead of manufacturing an entry.
        return (Registry<T>) empty();
    }

    private synchronized Registry<Biome> biomes() {
        if (biomeRegistry == null) biomeRegistry = registry(Biome.class, biomes);
        return biomeRegistry;
    }

    private synchronized Registry<Art> paintings() {
        if (paintingRegistry == null) paintingRegistry = registry(Art.class, paintings);
        return paintingRegistry;
    }

    private synchronized Registry<BlockType> blocks() {
        if (blockRegistry == null) blockRegistry = registry(BlockType.class, blocks);
        return blockRegistry;
    }

    private synchronized Registry<Keyed> empty() {
        if (emptyRegistry == null) emptyRegistry = registry(Keyed.class, new ConcurrentHashMap<>());
        return emptyRegistry;
    }

    @SuppressWarnings("unchecked")
    private static <T extends Keyed> Registry<T> registry(Class<T> type, Map<String, T> values) {
        return (Registry<T>) Proxy.newProxyInstance(type.getClassLoader(), new Class<?>[]{Registry.class},
                (proxy, method, args) -> switch (method.getName()) {
                    case "get", "getOrThrow" -> {
                        String id = ((Key) args[0]).asString();
                        if (!id.startsWith("minecraft:")) throw new IllegalArgumentException(id);
                        if (type == Keyed.class) throw new UnsupportedOperationException("No test entry for " + id);
                        yield values.computeIfAbsent(id, unused -> entry(type, id));
                    }
                    case "stream" -> values.values().stream();
                    case "keyStream" -> values.values().stream().map(Keyed::getKey);
                    case "size" -> values.size();
                    case "iterator" -> values.values().iterator();
                    case "getKey" -> ((Keyed) args[0]).getKey();
                    case "toString" -> "TestRegistry(" + type.getSimpleName() + ")";
                    default -> throw new UnsupportedOperationException("Test registry method: " + method);
                });
    }

    @SuppressWarnings("unchecked")
    private static <T extends Keyed> T entry(Class<T> type, String id) {
        NamespacedKey key = NamespacedKey.fromString(id);
        String name = key.getKey().toUpperCase(java.util.Locale.ROOT);
        return (T) Proxy.newProxyInstance(type.getClassLoader(), new Class<?>[]{type},
                (proxy, method, args) -> switch (method.getName()) {
                    case "getKey" -> key;
                    case "name", "toString" -> name;
                    case "ordinal" -> 0;
                    case "compareTo" -> name.compareTo(((Keyed) args[0]).getKey().getKey());
                    case "getBlockWidth" -> "skeleton".equals(key.getKey()) ? 4 : 1;
                    case "getBlockHeight" -> "skeleton".equals(key.getKey()) ? 3 : 1;
                    case "isAir" -> name.equals("AIR") || name.equals("CAVE_AIR") || name.equals("VOID_AIR");
                    case "equals" -> proxy == args[0];
                    case "hashCode" -> System.identityHashCode(proxy);
                    default -> throw new UnsupportedOperationException("Test entry method: " + method);
                });
    }
}
