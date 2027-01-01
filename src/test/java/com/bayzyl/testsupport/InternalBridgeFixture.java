package com.bayzyl.testsupport;

import com.destroystokyo.paper.SkinParts;
import io.papermc.paper.InternalAPIBridge;
import io.papermc.paper.registry.RegistryAccess;
import io.papermc.paper.registry.RegistryKey;
import io.papermc.paper.command.brigadier.CommandSourceStack;
import io.papermc.paper.datacomponent.item.ResolvableProfile;
import io.papermc.paper.entity.poi.PoiType;
import io.papermc.paper.plugin.lifecycle.event.LifecycleEventManager;
import io.papermc.paper.world.damagesource.CombatEntry;
import io.papermc.paper.world.damagesource.FallLocationType;
import net.kyori.adventure.text.Component;
import net.kyori.adventure.text.flattener.ComponentFlattener;
import net.kyori.adventure.key.Key;
import org.bukkit.GameRule;
import org.bukkit.NamespacedKey;
import org.bukkit.Statistic;
import org.bukkit.attribute.Attributable;
import org.bukkit.block.Biome;
import org.bukkit.command.CommandSender;
import org.bukkit.damage.DamageEffect;
import org.bukkit.damage.DamageSource;
import org.bukkit.damage.DamageType;
import org.bukkit.entity.Entity;
import org.bukkit.entity.EntityType;
import org.bukkit.entity.LivingEntity;
import org.bukkit.entity.Pose;
import org.bukkit.entity.SpawnCategory;
import org.bukkit.inventory.ItemStack;
import org.bukkit.plugin.Plugin;
import org.bukkit.plugin.java.JavaPlugin;

import java.util.Set;
import java.util.function.BooleanSupplier;
import java.util.function.Function;
import java.util.function.Predicate;

/** Paper API requires this server service to initialize the legacy Biome.CUSTOM constant. */
public final class InternalBridgeFixture implements InternalAPIBridge {
    private static UnsupportedOperationException unsupported() {
        return new UnsupportedOperationException("Server-only Paper bridge used in an API-only test");
    }

    @Override public Biome constructLegacyCustomBiome() {
        return RegistryAccess.registryAccess().getRegistry(RegistryKey.BIOME)
                .getOrThrow(Key.key("minecraft", "custom"));
    }
    @Override public CombatEntry createCombatEntry(LivingEntity e, DamageSource d, float f) { throw unsupported(); }
    @Override public CombatEntry createCombatEntry(DamageSource d, float f, FallLocationType t, float g) { throw unsupported(); }
    @Override public Predicate<CommandSourceStack> restricted(Predicate<CommandSourceStack> p, boolean strict) { throw unsupported(); }
    @Override public ResolvableProfile defaultMannequinProfile() { throw unsupported(); }
    @Override public <C> io.papermc.paper.persistence.PersistentDataKey<C> createPersistentDataKey(
            Key key, org.bukkit.persistence.PersistentDataType<?, C> type) { throw unsupported(); }
    @Override public org.bukkit.enchantments.EnchantmentOffer[] rollEnchantmentOffers(
            ItemStack item, int seed, int shelves, int slot) { throw unsupported(); }
    @Override public SkinParts.Mutable allSkinParts() { throw unsupported(); }
    @Override public Component defaultMannequinDescription() { throw unsupported(); }
    @Override public <M, L> GameRule<L> legacyGameRuleBridge(GameRule<M> r, Function<L, M> toModern,
            Function<M, L> toLegacy, Class<L> type) { throw unsupported(); }
    @Override public Set<Pose> validMannequinPoses() { throw unsupported(); }
    @Override public PoiType.Occupancy createOccupancy(String s) { throw unsupported(); }
    @Override public DamageSource.Builder createDamageSourceBuilder(DamageType t) { throw unsupported(); }
    @Override public DamageEffect getDamageEffect(String s) { throw unsupported(); }
    @Override public String getTranslationKey(EntityType t) { throw unsupported(); }
    @Override public SpawnCategory getSpawnCategory(EntityType t) { throw unsupported(); }
    @Override public ItemStack deserializeItem(byte[] bytes) { throw unsupported(); }
    @Override public boolean hasDefaultEntityAttributes(NamespacedKey key) { throw unsupported(); }
    @Override public Attributable getDefaultEntityAttributes(NamespacedKey key) { throw unsupported(); }
    @Override public String getStatisticCriteriaKey(Statistic s) { throw unsupported(); }
    @Override public LifecycleEventManager<Plugin> createPluginLifecycleEventManager(JavaPlugin p,
            BooleanSupplier supplier) { throw unsupported(); }
    @Override public ItemStack createEmptyStack() { throw unsupported(); }
    @Override public Component resolveWithContext(Component component, CommandSender sender, Entity entity,
            boolean flag) { throw unsupported(); }
    @Override public ComponentFlattener componentFlattener() { throw unsupported(); }
}
