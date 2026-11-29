package com.bayzyl.platform;

import com.google.gson.Gson;
import com.google.gson.JsonObject;
import com.google.gson.JsonParser;
import org.bukkit.Bukkit;
import org.bukkit.entity.Player;

import java.lang.reflect.Method;
import java.util.Map;

/** Plain CraftBukkit has no public rich-chat or action-bar sender. Bind its 26.3 player transport once. */
final class CraftBukkitChat {
    private static final Gson JSON = new Gson();
    private static final Method PLAYER_HANDLE;
    private static final Method FROM_LEGACY;
    private static final Method FROM_JSON;
    private static final Method TO_JSON;
    private static final Method SEND;

    static {
        try {
            String craft = Bukkit.getServer().getClass().getPackageName();
            Class<?> chat = Class.forName(craft + ".util.CraftChatMessage");
            FROM_LEGACY = chat.getMethod("fromStringOrEmpty", String.class);
            Class<?> component = FROM_LEGACY.getReturnType();
            TO_JSON = chat.getMethod("toJSON", component);
            FROM_JSON = chat.getMethod("fromJSON", String.class);
            PLAYER_HANDLE = Class.forName(craft + ".entity.CraftPlayer").getMethod("getHandle");
            SEND = PLAYER_HANDLE.getReturnType().getMethod("sendSystemMessage", component, boolean.class);
        } catch (ReflectiveOperationException error) {
            throw new ExceptionInInitializerError(error);
        }
    }

    private CraftBukkitChat() {
    }

    static void clickable(Player player, String text, String command, String hover) {
        try {
            Object line = FROM_LEGACY.invoke(null, text);
            var children = new com.google.gson.JsonArray();
            children.add(JsonParser.parseString((String) TO_JSON.invoke(null, line)));
            JsonObject message = new JsonObject();
            message.addProperty("text", "");
            message.add("extra", children);
            message.add("click_event", JSON.toJsonTree(Map.of("action", "run_command", "command", command)));
            message.add("hover_event", JSON.toJsonTree(Map.of("action", "show_text", "value", hover)));
            SEND.invoke(PLAYER_HANDLE.invoke(player), FROM_JSON.invoke(null, message.toString()), false);
        } catch (ReflectiveOperationException error) {
            throw new IllegalStateException("Could not send a CraftBukkit 26.3 chat component", error);
        }
    }

    static void actionBar(Player player, String text) {
        try {
            SEND.invoke(PLAYER_HANDLE.invoke(player), FROM_LEGACY.invoke(null, text), true);
        } catch (ReflectiveOperationException error) {
            throw new IllegalStateException("Could not send a CraftBukkit 26.3 action bar", error);
        }
    }
}
