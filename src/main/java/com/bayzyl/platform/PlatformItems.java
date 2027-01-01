package com.bayzyl.platform;

import com.bayzyl.persistence.RecoverySnapshot.ItemPayload;
import org.bukkit.inventory.ItemStack;

import java.util.Base64;

public final class PlatformItems {
    private PlatformItems() {
    }

    public static ItemPayload detach(ItemStack stack) {
        return new ItemPayload(ItemPayload.PAPER_BYTES, Base64.getEncoder().encodeToString(stack.serializeAsBytes()));
    }

    public static ItemStack readPaperBytes(String encoded) {
        return ItemStack.deserializeBytes(Base64.getDecoder().decode(encoded));
    }
}
