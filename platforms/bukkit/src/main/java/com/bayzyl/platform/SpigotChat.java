package com.bayzyl.platform;

import net.md_5.bungee.api.ChatMessageType;
import net.md_5.bungee.api.chat.BaseComponent;
import net.md_5.bungee.api.chat.ClickEvent;
import net.md_5.bungee.api.chat.HoverEvent;
import net.md_5.bungee.api.chat.TextComponent;
import net.md_5.bungee.api.chat.hover.content.Text;
import org.bukkit.entity.Player;

/** Loaded only by servers that implement Spigot's player messaging API. */
final class SpigotChat {
    private SpigotChat() {
    }

    static void clickable(Player player, String text, String command, String hover) {
        BaseComponent line = TextComponent.fromLegacy(text);
        line.setClickEvent(new ClickEvent(ClickEvent.Action.RUN_COMMAND, command));
        line.setHoverEvent(new HoverEvent(HoverEvent.Action.SHOW_TEXT, new Text(hover)));
        player.spigot().sendMessage(line);
    }

    static void actionBar(Player player, String message) {
        player.spigot().sendMessage(ChatMessageType.ACTION_BAR, TextComponent.fromLegacy(message));
    }
}
