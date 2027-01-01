package com.bayzyl.blender.server;

import com.bayzyl.blender.protocol.ServerMessage;
import com.bayzyl.security.CommandCapability;
import org.bukkit.entity.Player;

import java.util.List;
import java.util.UUID;
import java.util.function.Consumer;
import java.util.function.Supplier;

/** What the link needs from the plugin around it. */
interface BlenderHost {
    void send(Player player, byte[] frame);

    boolean may(Player player, CommandCapability capability);

    /** True for players whose admin mode skips second confirmations. */
    boolean trusted(Player player);

    /** True while the player has an edit, copy or undo running. */
    boolean busy(UUID playerId);

    /** Called just before the mod starts an edit, with a few words for the recent edits list. */
    void beforeEdit(Player player, String description);

    List<ServerMessage.Brush> brushes(Player player);

    ServerMessage.Library library();

    int outlineColor(Player player);

    /** Tells the plugin whether the mod draws this player's selection, so the particles need not. */
    void showOverlay(UUID playerId, boolean modDrawsIt);

    /** Tells whoever runs the server about something that went wrong. */
    void report(String what, Throwable failure);

    /** Runs {@code work} away from the server's main thread and hands the result back on it. */
    <T> void compute(Supplier<T> work, Consumer<T> then);
}
