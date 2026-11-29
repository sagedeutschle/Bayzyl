package com.bayzyl.platform;

import com.mojang.datafixers.DSL;
import com.mojang.datafixers.DataFixer;
import com.mojang.serialization.Codec;
import com.mojang.serialization.Dynamic;
import com.mojang.serialization.DynamicOps;
import org.bukkit.Bukkit;
import org.bukkit.inventory.ItemStack;

import java.io.ByteArrayInputStream;
import java.io.InputStream;
import java.util.Base64;

/** Paper persists a vanilla, gzip-compressed item compound with its original DataVersion. */
final class PaperItemMigration {
    private PaperItemMigration() {
    }

    @SuppressWarnings("unchecked")
    static ItemStack read(String encoded) {
        byte[] bytes = Base64.getDecoder().decode(encoded);
        try {
            // These Minecraft types are supplied by the running 26.3 server. Resolve them only for old Paper saves.
            Class<?> tag = Class.forName("net.minecraft.nbt.CompoundTag");
            Class<?> accounter = Class.forName("net.minecraft.nbt.NbtAccounter");
            Object budget = accounter.getMethod("create", long.class).invoke(null, 256L * 1024 * 1024);
            Object compound = Class.forName("net.minecraft.nbt.NbtIo")
                    .getMethod("readCompressed", InputStream.class, accounter)
                    .invoke(null, new ByteArrayInputStream(bytes), budget);
            int from = (int) Class.forName("net.minecraft.nbt.NbtUtils")
                    .getMethod("getDataVersion", tag, int.class).invoke(null, compound, 0);
            int current = Bukkit.getUnsafe().getDataVersion();
            if (from > current) {
                throw new IllegalArgumentException("Item data comes from a newer Minecraft version");
            }
            var nbt = (DynamicOps<Object>) Class.forName("net.minecraft.nbt.NbtOps").getField("INSTANCE").get(null);
            if (from < current) {
                var type = (DSL.TypeReference) Class.forName("net.minecraft.util.datafix.fixes.References")
                        .getField("ITEM_STACK").get(null);
                var fixer = (DataFixer) Class.forName("net.minecraft.util.datafix.DataFixers")
                        .getMethod("getDataFixer").invoke(null);
                compound = fixer.update(type, new Dynamic<>(nbt, compound), from, current).getValue();
            }
            String craft = Bukkit.getServer().getClass().getPackageName();
            Object registry = Class.forName(craft + ".CraftRegistry").getMethod("getMinecraftRegistry").invoke(null);
            var registryOps = (DynamicOps<Object>) Class.forName("net.minecraft.core.HolderLookup$Provider")
                    .getMethod("createSerializationContext", DynamicOps.class).invoke(registry, nbt);
            Class<?> itemStack = Class.forName("net.minecraft.world.item.ItemStack");
            var codec = (Codec<?>) itemStack.getField("CODEC").get(null);
            Object decoded = codec.parse(registryOps, compound).getOrThrow();
            return (ItemStack) Class.forName(craft + ".inventory.CraftItemStack")
                    .getMethod("asBukkitCopy", itemStack).invoke(null, decoded);
        } catch (ReflectiveOperationException error) {
            throw new IllegalArgumentException("Could not decode a Paper item on this Bukkit server", error);
        }
    }
}
