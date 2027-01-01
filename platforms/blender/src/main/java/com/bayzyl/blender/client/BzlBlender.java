package com.bayzyl.blender.client;

import com.bayzyl.blender.client.link.BlenderPayload;
import com.bayzyl.blender.client.link.ServerSession;
import com.bayzyl.blender.client.render.BrushPreview;
import com.bayzyl.blender.client.render.GhostRenderer;
import com.bayzyl.blender.client.render.HotbarMarks;
import com.bayzyl.blender.client.render.ViewState;
import com.bayzyl.blender.client.render.WorldOverlay;
import com.bayzyl.blender.client.view.BuildView;
import com.mojang.blaze3d.platform.InputConstants;
import net.fabricmc.api.ClientModInitializer;
import net.fabricmc.fabric.api.client.event.lifecycle.v1.ClientTickEvents;
import net.fabricmc.fabric.api.client.keymapping.v1.KeyMappingHelper;
import net.fabricmc.fabric.api.client.networking.v1.ClientPlayConnectionEvents;
import net.fabricmc.fabric.api.client.networking.v1.ClientPlayNetworking;
import net.fabricmc.fabric.api.client.rendering.v1.hud.HudElementRegistry;
import net.fabricmc.fabric.api.client.rendering.v1.hud.VanillaHudElements;
import net.fabricmc.fabric.api.client.rendering.v1.level.LevelRenderContext;
import net.fabricmc.fabric.api.client.rendering.v1.level.LevelRenderEvents;
import net.fabricmc.fabric.api.networking.v1.PayloadTypeRegistry;
import net.fabricmc.loader.api.FabricLoader;
import net.minecraft.ChatFormatting;
import net.minecraft.client.KeyMapping;
import net.minecraft.client.Minecraft;
import net.minecraft.network.chat.Component;
import net.minecraft.resources.Identifier;

/** Starts the mod and connects its parts to the game. */
public final class BzlBlender implements ClientModInitializer {
    public static final String ID = "bzlblender";

    private static BzlBlender instance;

    private final ServerSession session = new ServerSession(frame -> ClientPlayNetworking.send(new BlenderPayload(frame)),
            FabricLoader.getInstance().getModContainer(ID).map(mod -> mod.getMetadata().getVersion().getFriendlyString()).orElse("dev"),
            System::currentTimeMillis);
    private final Editor editor = new Editor(session);
    private final GhostRenderer ghosts = new GhostRenderer();
    private final WorldOverlay overlay = new WorldOverlay(editor, ghosts);
    private final BrushPreview brushPreview = new BrushPreview(editor, ghosts);
    private final ViewState view = new ViewState();
    private KeyMapping openKey;
    /** Kept between openings, so the player finds the panels as they left them. */
    private BuildView buildView;
    private boolean announced;
    private int shownMessage;
    private boolean viewWasOpen;
    /** While a key is held the game counts it as pressed again and again, which would open the view it has just closed. */
    private boolean openKeyHeld;

    @Override
    public void onInitializeClient() {
        instance = this;
        GhostRenderer.prepare();
        connect();
        openKey = KeyMappingHelper.registerKeyMapping(new KeyMapping("key.bzlblender.build_view", InputConstants.Type.KEYBOARD,
                InputConstants.KEY_B, KeyMapping.Category.register(id("bzlblender"))));
        ClientTickEvents.END_CLIENT_TICK.register(this::tick);
        LevelRenderEvents.BEFORE_GIZMOS.register(this::drawInWorld);
        LevelRenderEvents.AFTER_RENDER_PASS.register(context -> ghosts.draw(context.levelState().cameraRenderState.pos));
        HudElementRegistry.attachElementAfter(VanillaHudElements.HOTBAR, id("brush_marks"), new HotbarMarks(session)::draw);
        // While the cursor is free, the middle of the screen means nothing.
        HudElementRegistry.replaceElement(VanillaHudElements.CROSSHAIR, crosshair -> (graphics, delta) -> {
            if (!isBuildViewOpen()) {
                crosshair.extractRenderState(graphics, delta);
            }
        });
        LevelRenderEvents.BEFORE_BLOCK_OUTLINE.register((context, outline) -> !isBuildViewOpen());
    }

    private static boolean isBuildViewOpen() {
        return Minecraft.getInstance().gui.screen() instanceof BuildView;
    }

    /** The running mod, for tests. */
    public static BzlBlender get() {
        return instance;
    }

    public Editor editor() {
        return editor;
    }

    public ViewState view() {
        return view;
    }

    private static Identifier id(String path) {
        return Identifier.fromNamespaceAndPath(ID, path);
    }

    private void connect() {
        PayloadTypeRegistry.serverboundPlay().register(BlenderPayload.TYPE, BlenderPayload.CODEC);
        PayloadTypeRegistry.clientboundPlay().register(BlenderPayload.TYPE, BlenderPayload.CODEC);
        ClientPlayNetworking.registerGlobalReceiver(BlenderPayload.TYPE, (payload, context) -> session.receive(payload.frame()));
        // A proxy can move the player to another server without a disconnect, so every new start counts as well.
        ClientPlayConnectionEvents.INIT.register((handler, client) -> client.execute(this::startOver));
        ClientPlayConnectionEvents.DISCONNECT.register((handler, client) -> client.execute(this::startOver));
    }

    private void startOver() {
        session.startOver();
        editor.reset();
        brushPreview.clear();
        buildView = null;
        announced = false;
    }

    private void tick(Minecraft minecraft) {
        // Greeting any earlier, such as when joining, would be too soon: the server does not know yet that this mod
        // listens on the channel, and would drop its own answer.
        if (minecraft.player != null && ClientPlayNetworking.canSend(BlenderPayload.TYPE)) {
            session.channelOpened();
        }
        editor.tick();
        boolean viewIsOpen = isBuildViewOpen();
        if (!viewIsOpen && editor.held() != null && !editor.isPlacing()) {
            // The answer to the last Enter came after the view was closed.
            editor.letGo();
            editor.say("Let go. Nothing was changed.", false);
        }
        InputConstants.Key key = KeyMappingHelper.getBoundKeyOf(openKey);
        openKeyHeld = (openKeyHeld || viewWasOpen && !viewIsOpen) && key.getType() == InputConstants.Type.KEYBOARD
                && InputConstants.isKeyDown(key.getValue());
        viewWasOpen = viewIsOpen;
        while (openKey.consumeClick()) {
            if (!openKeyHeld) {
                openBuildView(minecraft);
            }
        }
        if (session.ready() && !announced && minecraft.player != null) {
            announced = true;
            editor.say(Component.translatable("bzlblender.connected", openKey.getTranslatedKeyMessage()).getString(), false);
        }
        // The build view has its own place for messages. Outside it they go above the hotbar.
        String message = editor.message();
        if (editor.messageNumber() != shownMessage) {
            shownMessage = editor.messageNumber();
            if (!message.isEmpty() && !isBuildViewOpen()) {
                minecraft.gui.hud.setOverlayMessage(Component.literal(message)
                        .withStyle(editor.messageIsBad() ? ChatFormatting.RED : ChatFormatting.WHITE), false);
            }
        }
    }

    private void openBuildView(Minecraft minecraft) {
        if (minecraft.player == null) {
            return;
        }
        switch (session.status()) {
            case READY -> {
                if (buildView == null) {
                    buildView = new BuildView(editor, overlay, view, openKey);
                }
                minecraft.gui.setScreen(buildView);
            }
            case GREETING -> {
                editor.say(Component.translatable("bzlblender.waiting").getString(), true);
                session.askAgain();
            }
            case REFUSED -> {
                editor.say(session.refusal(), true);
                announced = false;
                session.askAgain();
            }
            case ABSENT -> editor.say(Component.translatable("bzlblender.absent").getString(), true);
        }
    }

    private void drawInWorld(LevelRenderContext context) {
        view.capture(context.levelState().cameraRenderState);
        Minecraft minecraft = Minecraft.getInstance();
        if (!session.ready() || minecraft.player == null) {
            return;
        }
        try (var ignored = context.levelRenderer().collectPerFrameRenderThreadGizmos()) {
            overlay.draw(view);
            if (editor.held() == null && !isBuildViewOpen()) {
                brushPreview.show(context.levelState().worldPartialTicks);
            }
        }
    }
}
