package com.bayzyl.fabric;

import com.bayzyl.CommandRegistry;
import com.bayzyl.CommandSpec;
import com.bayzyl.planning.CommandNames;
import com.mojang.brigadier.CommandDispatcher;
import com.mojang.brigadier.arguments.StringArgumentType;
import com.mojang.brigadier.builder.LiteralArgumentBuilder;
import com.mojang.brigadier.tree.CommandNode;
import net.minecraft.commands.CommandSourceStack;
import net.minecraft.commands.SharedSuggestionProvider;

import java.util.Locale;
import java.util.Map;

import static net.minecraft.commands.Commands.*;

final class FabricGuide {
    private static final Map<String, String> FABRIC_USAGE = Map.ofEntries(
            Map.entry("pos1", "[x y z]"), Map.entry("pos2", "[x y z]"),
            Map.entry("set", "<block> [confirm]"), Map.entry("walls", "<block> [confirm]"),
            Map.entry("outline", "<block> [confirm]"), Map.entry("ellipsoid", "<block> [confirm]"),
            Map.entry("replace", "<from> <to> [confirm]"), Map.entry("paste", "[x y z] [confirm]"),
            Map.entry("cut", "[confirm]"));

    static void register(CommandDispatcher<CommandSourceStack> dispatcher, LiteralArgumentBuilder<CommandSourceStack> root) {
        root.executes(ctx -> start(ctx.getSource()));
        root.then(literal("help").executes(ctx -> start(ctx.getSource()))
                .then(argument("topic", StringArgumentType.greedyString())
                        .suggests((ctx, builder) -> SharedSuggestionProvider.suggest(
                                java.util.stream.Stream.concat(java.util.stream.Stream.of("start", "find"),
                                        dispatcher.getRoot().getChild("bzl").getChildren().stream().map(CommandNode::getName)), builder))
                        .executes(ctx -> help(ctx.getSource(), dispatcher, StringArgumentType.getString(ctx, "topic")))));
        for (var entry : CommandNames.ALIASES.entrySet()) {
            var target = root.getArguments().stream().filter(n -> n.getName().equals(entry.getValue())).findFirst();
            if (target.isPresent()) {
                var alias = literal(entry.getKey()).redirect(target.get()).executes(target.get().getCommand());
                BayzylFabric.add(dispatcher, root, alias);
            }
        }
        var registered = dispatcher.register(root);
        dispatcher.register(literal("bayzyl").requires(hasPermission(LEVEL_GAMEMASTERS))
                .executes(registered.getCommand()).redirect(registered));
    }

    private static int start(CommandSourceStack source) {
        CommandNames.FIRST_EDIT.forEach(line -> BayzylFabric.say(source, line));
        return 1;
    }

    private static int help(CommandSourceStack source, CommandDispatcher<CommandSourceStack> dispatcher, String topic) {
        var root = dispatcher.getRoot().getChild("bzl");
        String query = topic.strip().toLowerCase(Locale.ROOT);
        if (query.equals("start")) return start(source);
        if (query.equals("find")) return BayzylFabric.say(source, "Type a search word, for example /bayzyl help find water.");
        if (query.startsWith("find ")) query = query.substring(5).strip();
        else {
            String name = CommandNames.ALIASES.getOrDefault(query, query);
            var node = root.getChild(name);
            if (node != null) {
                BayzylFabric.say(source, description(name));
                String usage = syntax(name, dispatcher, node, source);
                BayzylFabric.say(source, "/bayzyl " + CommandNames.display(name) + (usage.isEmpty() ? "" : " " + usage));
                String example = CommandNames.EXAMPLES.get(name);
                if (example != null) BayzylFabric.say(source, "Try " + example);
                return 1;
            }
        }
        int matches = 0;
        for (var node : root.getChildren()) {
            String name = node.getName();
            if (!CommandNames.ALIASES.containsKey(name) && CommandNames.matches(query, name, description(name), "")) {
                if (++matches <= 10) BayzylFabric.say(source, "/" + CommandNames.display(name) + " — " + description(name));
            }
        }
        if (matches == 0) BayzylFabric.say(source, "No Fabric commands matched “" + query + "”. Press Tab after /bayzyl.");
        if (matches > 10) BayzylFabric.say(source, "Showing 10 of " + matches + ". Add another search word.");
        return 1;
    }

    private static String syntax(String name, CommandDispatcher<CommandSourceStack> dispatcher,
                                 CommandNode<CommandSourceStack> node, CommandSourceStack source) {
        if (FABRIC_USAGE.containsKey(name)) return FABRIC_USAGE.get(name);
        for (var kind : ShapeCommands.Kind.values()) {
            String shape = kind.name().toLowerCase(Locale.ROOT);
            if (name.equals(shape) || name.equals("h" + shape)) {
                return "<block> <radius>" + (kind == ShapeCommands.Kind.CYL ? " [height]" : "")
                        + " [at:player|at:target|at:selection-center|at x y z] [confirm]";
            }
        }
        String canonical = name.equals("audit") ? "redstoneaudit" : name;
        var spec = CommandRegistry.getAllCommands().stream().filter(s -> s.name().equals(canonical)).findFirst();
        if (spec.isPresent() && CommandNames.EXAMPLES.containsKey(canonical)) {
            return spec.get().usage().replaceFirst("^/[^ ]+ *", "");
        }
        return String.join(" | ", dispatcher.getSmartUsage(node, source).values());
    }

    private static String description(String name) {
        return switch (name) {
            case "pos1" -> "Mark the first corner at your feet or at the supplied coordinates.";
            case "pos2" -> "Mark the opposite corner at your feet or at the supplied coordinates.";
            case "set" -> "Fill the space between your two corners with a block or block state.";
            case "replace" -> "Change matching blocks in the selection to a different block or state.";
            case "wand" -> "Mark blocks with your wand. Left-click for corner 1 and right-click for corner 2.";
            case "fabric" -> "Show the installed Fabric edition and Minecraft version.";
            case "outline" -> "Cover the outer faces of your selection.";
            case "ellipsoid" -> "Fill an oval that fits inside your selection.";
            case "help" -> "Find a command by name or by what it does.";
            case "audit" -> description("redstoneaudit");
            default -> CommandRegistry.getAllCommands().stream().filter(s -> s.name().equals(name))
                    .map(CommandSpec::description).findFirst().orElse(name);
        };
    }
}
