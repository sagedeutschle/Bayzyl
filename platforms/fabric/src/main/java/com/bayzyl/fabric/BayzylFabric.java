package com.bayzyl.fabric;

import com.mojang.brigadier.CommandDispatcher;
import com.mojang.brigadier.builder.ArgumentBuilder;
import com.mojang.brigadier.builder.LiteralArgumentBuilder;
import com.mojang.brigadier.context.CommandContext;
import com.mojang.brigadier.exceptions.CommandSyntaxException;
import net.fabricmc.api.ModInitializer;
import net.fabricmc.fabric.api.command.v2.CommandRegistrationCallback;
import net.fabricmc.fabric.api.event.lifecycle.v1.ServerLifecycleEvents;
import net.fabricmc.fabric.api.event.player.AttackBlockCallback;
import net.fabricmc.fabric.api.event.player.UseBlockCallback;
import net.fabricmc.fabric.api.networking.v1.ServerPlayConnectionEvents;
import net.minecraft.commands.CommandBuildContext;
import net.minecraft.commands.CommandSourceStack;
import net.minecraft.commands.arguments.blocks.BlockInput;
import net.minecraft.commands.arguments.blocks.BlockStateArgument;
import net.minecraft.commands.arguments.coordinates.BlockPosArgument;
import net.minecraft.core.BlockPos;
import net.minecraft.core.component.DataComponents;
import net.minecraft.network.chat.Component;
import net.minecraft.server.level.ServerPlayer;
import net.minecraft.world.InteractionHand;
import net.minecraft.world.InteractionResult;
import net.minecraft.world.entity.player.Player;
import net.minecraft.world.item.ItemStack;
import net.minecraft.world.item.Items;
import net.minecraft.world.item.component.CustomData;
import org.slf4j.LoggerFactory;

import java.util.HashMap;
import java.util.Map;
import java.util.UUID;

import static net.minecraft.commands.Commands.*;

public final class BayzylFabric implements ModInitializer {
    private static final Map<UUID, BuilderSession> PLAYERS = new HashMap<>();
    private static BuilderSession console = new BuilderSession();
    private static final String HELP = "Selection: /wand, /pos1 [x y z], /pos2 [x y z], /measure. "
            + "Edit: /set, /replace, /walls, /outline, /ellipsoid. Shape: /sphere, /dome, /bowl, /cyl, /pyramid (prefix h for hollow). Clipboard: /copy, /cut, /paste [x y z]. "
            + "History: /undo, /redo. Circuit: /redstoneaudit [show | page | suggest | fix | clear]. "
            + "Every command is also available under /bzl.";

    @Override
    public void onInitialize() {
        CommandRegistrationCallback.EVENT.register((dispatcher, registry, environment) -> register(dispatcher, registry));
        ServerPlayConnectionEvents.DISCONNECT.register((connection, server) -> PLAYERS.remove(connection.getPlayer().getUUID()));
        ServerLifecycleEvents.SERVER_STOPPED.register(server -> {
            PLAYERS.clear();
            console = new BuilderSession();
        });
        AttackBlockCallback.EVENT.register((player, level, hand, pos, direction) -> wandClick(player, hand, pos, 1));
        UseBlockCallback.EVENT.register((player, level, hand, hit) -> wandClick(player, hand, hit.getBlockPos(), 2));
        LoggerFactory.getLogger("bayzyl").info("Bayzyl Fabric builder commands registered for Minecraft 26.3");
    }

    static BuilderSession session(CommandSourceStack source) {
        return source.getPlayer() == null ? console : PLAYERS.computeIfAbsent(source.getPlayer().getUUID(), id -> new BuilderSession());
    }

    static int say(CommandSourceStack source, String message) {
        source.sendSuccess(() -> Component.literal(message), false);
        return 1;
    }

    private static void register(CommandDispatcher<CommandSourceStack> dispatcher, CommandBuildContext registry) {
        var root = literal("bzl").requires(hasPermission(LEVEL_GAMEMASTERS)).executes(c -> say(c.getSource(), HELP));
        root.then(literal("help").executes(c -> say(c.getSource(), HELP)));
        root.then(literal("fabric").executes(c -> say(c.getSource(), "Bayzyl Fabric 0.2.0-alpha.3 for Minecraft 26.3")));
        add(dispatcher, root, literal("wand").executes(c -> giveWand(c.getSource())));
        for (int i = 1; i <= 2; i++) {
            int corner = i;
            add(dispatcher, root, literal("pos" + i).executes(c -> select(c.getSource(), corner, position(c)))
                    .then(argument("pos", BlockPosArgument.blockPos()).executes(c -> select(c.getSource(), corner, position(c)))));
        }
        add(dispatcher, root, literal("measure").executes(c -> {
            Region region = session(c.getSource()).selection(c.getSource().getLevel());
            return say(c.getSource(), region.min().toShortString() + " through " + region.max().toShortString()
                    + " (" + region.volume() + " blocks)");
        }));
        for (BuilderSession.Shape shape : BuilderSession.Shape.values()) {
            String name = switch (shape) { case SOLID -> "set"; case WALLS -> "walls"; case OUTLINE -> "outline"; case ELLIPSOID -> "ellipsoid"; };
            add(dispatcher, root, literal(name).then(confirmable(argument("block", BlockStateArgument.block(registry)),
                    (c, confirmed) -> fill(c, shape, false, confirmed))));
        }
        for (ShapeCommands.Kind kind : ShapeCommands.Kind.values()) {
            String name = kind.name().toLowerCase(java.util.Locale.ROOT);
            add(dispatcher, root, ShapeCommands.tree(name, kind, false, registry));
            add(dispatcher, root, ShapeCommands.tree("h" + name, kind, true, registry));
        }
        add(dispatcher, root, literal("replace").then(argument("from", BlockStateArgument.block(registry))
                .then(confirmable(argument("block", BlockStateArgument.block(registry)), (c, confirmed) ->
                        fill(c, BuilderSession.Shape.SOLID, true, confirmed)))));
        add(dispatcher, root, literal("copy").executes(c -> copy(c.getSource(), false, false)));
        add(dispatcher, root, confirmable(literal("cut"), (c, confirmed) -> copy(c.getSource(), true, confirmed)));
        add(dispatcher, root, confirmable(literal("paste"), BayzylFabric::paste)
                .then(confirmable(argument("pos", BlockPosArgument.blockPos()), BayzylFabric::paste)));
        for (boolean forward : new boolean[]{false, true}) {
            add(dispatcher, root, literal(forward ? "redo" : "undo").executes(c -> {
                CommandSourceStack src = c.getSource();
                int count = session(src).replay(src.getLevel(), forward);
                return say(src, (forward ? "Redid " : "Undid ") + count + " block changes.");
            }));
        }
        root.then(AuditCommands.tree("audit"));
        add(dispatcher, root, AuditCommands.tree("redstoneaudit"));
        dispatcher.register(root);
    }

    private static void add(CommandDispatcher<CommandSourceStack> dispatcher, LiteralArgumentBuilder<CommandSourceStack> root,
                            LiteralArgumentBuilder<CommandSourceStack> command) {
        command.requires(hasPermission(LEVEL_GAMEMASTERS));
        root.then(command);
        if (dispatcher.getRoot().getChild(command.getLiteral()) == null) dispatcher.register(command);
    }

    @FunctionalInterface
    interface EditCommand { int run(CommandContext<CommandSourceStack> ctx, boolean confirmed) throws CommandSyntaxException; }

    static <T extends ArgumentBuilder<CommandSourceStack, T>> T confirmable(T node, EditCommand command) {
        node.executes(ctx -> command.run(ctx, false));
        for (String confirmation : new String[]{"confirm", "confirm:true"}) {
            node.then(literal(confirmation).executes(ctx -> command.run(ctx, true)));
        }
        return node;
    }

    private static int fill(CommandContext<CommandSourceStack> ctx, BuilderSession.Shape shape, boolean replace, boolean confirmed)
            throws CommandSyntaxException {
        CommandSourceStack src = ctx.getSource();
        BlockInput from = replace ? BlockStateArgument.getBlock(ctx, "from") : null;
        Placement to = Placement.from(ctx);
        int count = session(src).fill(src.getLevel(), to, shape, pos -> from == null || from.test(src.getLevel(), pos), confirmed);
        return say(src, "Changed " + count + " blocks.");
    }

    private static BlockPos position(CommandContext<CommandSourceStack> ctx) throws CommandSyntaxException {
        if (ctx.getNodes().stream().anyMatch(node -> node.getNode().getName().equals("pos"))) {
            return BlockPosArgument.getLoadedBlockPos(ctx, "pos");
        }
        return BlockPos.containing(ctx.getSource().getPosition());
    }

    private static int select(CommandSourceStack src, int index, BlockPos pos) {
        session(src).corner(src.getLevel(), index, pos);
        return say(src, "Corner " + index + " at " + pos.toShortString() + ".");
    }

    private static int copy(CommandSourceStack src, boolean cut, boolean confirmed) throws CommandSyntaxException {
        int count = session(src).copy(src.getLevel(), cut, confirmed);
        return say(src, (cut ? "Cut " : "Copied ") + count + " blocks. /paste anchors the lowest corner.");
    }

    private static int paste(CommandContext<CommandSourceStack> ctx, boolean confirmed) throws CommandSyntaxException {
        var src = ctx.getSource();
        int count = session(src).paste(src.getLevel(), position(ctx), confirmed);
        return say(src, "Pasted " + count + " changed blocks.");
    }

    private static int giveWand(CommandSourceStack src) throws CommandSyntaxException {
        ServerPlayer player = src.getPlayerOrException();
        ItemStack wand = new ItemStack(Items.STICK);
        wand.set(DataComponents.CUSTOM_NAME, Component.literal("Bayzyl Selection Wand"));
        CustomData.update(DataComponents.CUSTOM_DATA, wand, tag -> tag.putBoolean("bayzyl_wand", true));
        if (!player.getInventory().add(wand)) throw Region.error("Free an inventory slot for the wand.");
        return say(src, "Left-click a block for corner 1. Right-click a block for corner 2.");
    }

    private static InteractionResult wandClick(Player player, InteractionHand hand, BlockPos pos, int corner) {
        if (hand != InteractionHand.MAIN_HAND || player.isSpectator()) return InteractionResult.PASS;
        ItemStack stack = player.getItemInHand(hand);
        if (!stack.is(Items.STICK)) return InteractionResult.PASS;
        var data = stack.get(DataComponents.CUSTOM_DATA);
        if (data == null || !data.copyTag().getBooleanOr("bayzyl_wand", false)) return InteractionResult.PASS;
        if (player instanceof ServerPlayer operator) {
            var src = operator.createCommandSourceStack();
            if (!hasPermission(LEVEL_GAMEMASTERS).test(src)) return InteractionResult.FAIL;
            select(src, corner, pos);
        }
        return InteractionResult.SUCCESS;
    }
}
