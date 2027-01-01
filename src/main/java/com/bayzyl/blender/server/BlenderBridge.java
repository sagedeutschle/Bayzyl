package com.bayzyl.blender.server;

import com.bayzyl.AdminModeService;
import com.bayzyl.BrushPresetService;
import com.bayzyl.BuilderKitService;
import com.bayzyl.BuilderKitSummary;
import com.bayzyl.BuilderProfileService;
import com.bayzyl.BuilderProfileSummary;
import com.bayzyl.ClipboardManager;
import com.bayzyl.EditService;
import com.bayzyl.HistoryService;
import com.bayzyl.RecentEditTrailService;
import com.bayzyl.SelectionManager;
import com.bayzyl.ToolManager;
import com.bayzyl.VisualizationManager;
import com.bayzyl.blender.protocol.BlenderProtocol;
import com.bayzyl.blender.protocol.ServerMessage;
import com.bayzyl.security.BayzylAccess;
import com.bayzyl.security.CommandCapability;
import org.bukkit.Bukkit;
import org.bukkit.entity.Player;
import org.bukkit.event.EventHandler;
import org.bukkit.event.EventPriority;
import org.bukkit.event.Listener;
import org.bukkit.event.player.PlayerQuitEvent;
import org.bukkit.plugin.IllegalPluginAccessException;
import org.bukkit.plugin.java.JavaPlugin;
import org.bukkit.plugin.messaging.PluginMessageListener;

import java.util.List;
import java.util.UUID;
import java.util.function.Consumer;
import java.util.function.Supplier;
import java.util.logging.Level;

/** Connects the {@link BlenderLink} to a running server. */
public final class BlenderBridge implements BlenderHost, PluginMessageListener, Listener {
    private static final long TICKS_PER_ROUND = 2L;
    private static final int MAX_LISTED = 1_000;
    private static final int MAX_TEXT = 200;

    private final JavaPlugin plugin;
    private final EditService editService;
    private final HistoryService historyService;
    private final VisualizationManager visualizationManager;
    private final AdminModeService adminModeService;
    private final BayzylAccess access;
    private final RecentEditTrailService trail;
    private final BuilderKitService kits;
    private final BuilderProfileService profiles;
    private final BrushPresetService savedBrushes;
    private final HotbarBrushes hotbar;
    private final BlenderLink link;

    public BlenderBridge(JavaPlugin plugin, SelectionManager selectionManager, ClipboardManager clipboardManager,
                         EditService editService, HistoryService historyService, VisualizationManager visualizationManager,
                         ToolManager toolManager, AdminModeService adminModeService, BayzylAccess access,
                         RecentEditTrailService trail, BuilderKitService kits, BuilderProfileService profiles,
                         BrushPresetService savedBrushes) {
        this.plugin = plugin;
        this.editService = editService;
        this.historyService = historyService;
        this.visualizationManager = visualizationManager;
        this.adminModeService = adminModeService;
        this.access = access;
        this.trail = trail;
        this.kits = kits;
        this.profiles = profiles;
        this.savedBrushes = savedBrushes;
        this.hotbar = new HotbarBrushes(toolManager);
        this.link = new BlenderLink(this, selectionManager, clipboardManager, editService.bulkEdits(),
                plugin.getDescription().getVersion(), System::nanoTime);
    }

    /** Starts listening. Servers announce the channel to clients, which is how the mod knows to say hello. */
    public void start() {
        Bukkit.getMessenger().registerOutgoingPluginChannel(plugin, BlenderProtocol.CHANNEL);
        Bukkit.getMessenger().registerIncomingPluginChannel(plugin, BlenderProtocol.CHANNEL, this);
        Bukkit.getPluginManager().registerEvents(this, plugin);
        Bukkit.getScheduler().runTaskTimer(plugin, () -> link.tick(Bukkit.getOnlinePlayers()), TICKS_PER_ROUND, TICKS_PER_ROUND);
    }

    @Override
    public void onPluginMessageReceived(String channel, Player player, byte[] message) {
        if (!channel.equals(BlenderProtocol.CHANNEL)) {
            return;
        }
        if (Bukkit.isPrimaryThread()) {
            link.receive(player, message);
        } else {
            Bukkit.getScheduler().runTask(plugin, () -> link.receive(player, message));
        }
    }

    /** Runs after Bayzyl's own quit handling, which may still finish a move and report it. */
    @EventHandler(priority = EventPriority.MONITOR)
    public void onQuit(PlayerQuitEvent event) {
        link.forget(event.getPlayer().getUniqueId());
    }

    @Override
    public void send(Player player, byte[] frame) {
        // Edits are still finished while the plugin shuts down, but by then the server lets it send nothing.
        if (plugin.isEnabled()) {
            player.sendPluginMessage(plugin, BlenderProtocol.CHANNEL, frame);
        }
    }

    @Override
    public void report(String what, Throwable failure) {
        plugin.getLogger().log(Level.WARNING, what, failure);
    }

    @Override
    public boolean may(Player player, CommandCapability capability) {
        return access.allowed(player, capability);
    }

    @Override
    public boolean trusted(Player player) {
        return adminModeService.isActive(player, access);
    }

    @Override
    public boolean busy(UUID playerId) {
        return editService.hasPasteTask(playerId) || editService.hasCopyTask(playerId)
                || historyService.hasAsyncHistoryTask(playerId);
    }

    @Override
    public void beforeEdit(Player player, String description) {
        editService.clearNudgeSession(player.getUniqueId());
        trail.record(player.getUniqueId(), description);
    }

    @Override
    public List<ServerMessage.Brush> brushes(Player player) {
        return hotbar.read(player);
    }

    @Override
    public ServerMessage.Library library() {
        return new ServerMessage.Library(
                kits.listKitSummaries().stream().limit(MAX_LISTED).map(BlenderBridge::describe).toList(),
                profiles.listProfileSummaries().stream().limit(MAX_LISTED).map(BlenderBridge::describe).toList(),
                savedBrushes.listBrushes().stream().limit(MAX_LISTED).map(BlenderBridge::shorten).toList());
    }

    private static ServerMessage.Kit describe(BuilderKitSummary kit) {
        return new ServerMessage.Kit(shorten(kit.name()), shorten(kit.theme()), shorten(kit.note()),
                shorten(kit.iconMaterialKey()), kit.itemCount());
    }

    private static ServerMessage.Profile describe(BuilderProfileSummary profile) {
        String detail = profile.hasToolbar() && profile.hasConfig() ? "Toolbar and settings"
                : profile.hasToolbar() ? "Toolbar" : "Settings";
        return new ServerMessage.Profile(shorten(profile.name()), detail);
    }

    private static String shorten(String text) {
        if (text == null) {
            return "";
        }
        return text.length() <= MAX_TEXT ? text : text.substring(0, MAX_TEXT);
    }

    @Override
    public int outlineColor(Player player) {
        return visualizationManager.outlineColor(player.getUniqueId()).asRGB();
    }

    @Override
    public void showOverlay(UUID playerId, boolean modDrawsIt) {
        visualizationManager.setDrawnByMod(playerId, modDrawsIt);
    }

    @Override
    public <T> void compute(Supplier<T> work, Consumer<T> then) {
        Bukkit.getScheduler().runTaskAsynchronously(plugin, () -> {
            T result = work.get();
            try {
                Bukkit.getScheduler().runTask(plugin, () -> then.accept(result));
            } catch (IllegalPluginAccessException | IllegalStateException shuttingDown) {
                // The server is stopping, so nobody is waiting for this any more.
            }
        });
    }
}
