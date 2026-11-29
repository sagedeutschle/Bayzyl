package com.bayzyl.platform;

import com.bayzyl.persistence.RecoverySnapshot.ItemPayload;
import org.bukkit.configuration.file.YamlConfiguration;
import org.bukkit.inventory.ItemStack;
import org.yaml.snakeyaml.LoaderOptions;
import org.yaml.snakeyaml.Yaml;
import org.yaml.snakeyaml.constructor.SafeConstructor;

import java.util.Map;

public final class PlatformItems {
    private PlatformItems() {
    }

    public static ItemPayload detach(ItemStack stack) {
        // Let Bukkit serialize nested meta and components through their registered configuration aliases.
        // Parse our own output into a plain mapping for the detached recovery snapshot.
        YamlConfiguration yaml = new YamlConfiguration();
        yaml.set("item", stack);
        Map<?, ?> document = new Yaml(new SafeConstructor(new LoaderOptions())).load(yaml.saveToString());
        return new ItemPayload(ItemPayload.BUKKIT_MAP, document.get("item"));
    }

    public static ItemStack readPaperBytes(String encoded) {
        return PaperItemMigration.read(encoded);
    }
}
