package com.bayzyl.platform;

import com.bayzyl.BrushMenuService;
import io.papermc.paper.event.player.AsyncChatEvent;
import net.kyori.adventure.text.Component;
import net.kyori.adventure.text.event.ClickEvent;
import net.kyori.adventure.text.event.HoverEvent;
import net.kyori.adventure.text.serializer.legacy.LegacyComponentSerializer;
import net.md_5.bungee.api.ChatMessageType;
import net.md_5.bungee.api.chat.TextComponent;
import org.bukkit.command.CommandSender;
import org.bukkit.entity.Player;
import org.bukkit.event.EventHandler;
import org.bukkit.event.Listener;

public final class PlatformChat implements Listener {
    private final BrushMenuService brushes;

    public PlatformChat(BrushMenuService brushes) {
        this.brushes = brushes;
    }

    @EventHandler
    public void onChat(AsyncChatEvent event) {
        if (brushes.handleChat(event.getPlayer(), event.signedMessage().message())) {
            event.setCancelled(true);
        }
    }

    public static void clickable(CommandSender sender, String text, String command, String hover) {
        sender.sendMessage(LegacyComponentSerializer.legacySection().deserialize(text)
                .clickEvent(ClickEvent.runCommand(command))
                .hoverEvent(HoverEvent.showText(Component.text(hover))));
    }

    public static void actionBar(Player player, String message) {
        player.spigot().sendMessage(ChatMessageType.ACTION_BAR, TextComponent.fromLegacyText(message));
    }
}
