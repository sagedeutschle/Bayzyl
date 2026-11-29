package com.bayzyl.platform;

import com.bayzyl.BrushMenuService;
import org.bukkit.command.CommandSender;
import org.bukkit.entity.Player;
import org.bukkit.event.EventHandler;
import org.bukkit.event.Listener;
import org.bukkit.event.player.AsyncPlayerChatEvent;

public final class PlatformChat implements Listener {
    private static final boolean HAS_SPIGOT_CHAT = hasSpigotChat();
    private final BrushMenuService brushes;

    public PlatformChat(BrushMenuService brushes) {
        this.brushes = brushes;
    }

    private static boolean hasSpigotChat() {
        try {
            Player.class.getMethod("spigot");
            return true;
        } catch (NoSuchMethodException missing) {
            return false;
        }
    }

    @EventHandler
    public void onChat(AsyncPlayerChatEvent event) {
        if (brushes.handleChat(event.getPlayer(), event.getMessage())) {
            event.setCancelled(true);
        }
    }

    public static void clickable(CommandSender sender, String text, String command, String hover) {
        if (!(sender instanceof Player player)) {
            sender.sendMessage(text);
        } else if (HAS_SPIGOT_CHAT) {
            SpigotChat.clickable(player, text, command, hover);
        } else {
            CraftBukkitChat.clickable(player, text, command, hover);
        }
    }

    public static void actionBar(Player player, String message) {
        if (HAS_SPIGOT_CHAT) {
            SpigotChat.actionBar(player, message);
        } else {
            CraftBukkitChat.actionBar(player, message);
        }
    }
}
