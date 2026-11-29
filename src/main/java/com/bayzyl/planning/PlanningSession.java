package com.bayzyl.planning;

import com.bayzyl.planning.BuildPlan.*;

import java.util.*;

public final class PlanningSession {
    private record Preview(String world, Pos first, Pos second, BuildPlan plan, long expires) {}

    private final Map<String, Preview> previews = new HashMap<>();

    public interface Context extends BuildPlan.World {
        String dimension();

        Pos first();

        Pos second();

        void show(Edit edit);

        void apply(BuildPlan plan);
    }

    public List<String> run(String command, Context ctx, String[] args) {
        boolean refit = command.equals("refit");
        String name = refit ? "refit" : "roadplanner";
        String verb = args.length == 0 ? "help" : args[0].toLowerCase(Locale.ROOT);
        switch (verb) {
            case "help":
                return List.of(
                        refit
                                ? "/refit preview <from> <to> | apply | cancel | skipped [page]"
                                : "/roadplanner preview [width:5] [slope:4] [radius:3] [cut:8]"
                                      + " [fill:8] [wallheight:8] [surface:gravel]"
                                      + " [retaining:stone_bricks] | apply | cancel");
            case "cancel":
                if (args.length != 1)
                    throw new IllegalArgumentException("Use /" + name + " cancel.");
                return List.of(
                        previews.remove(name) == null
                                ? "No pending preview."
                                : "Preview cancelled.");
            case "preview":
                previews.remove(name);
                Pos first = ctx.first(), second = ctx.second();
                BuildPlan plan;
                if (refit) {
                    if (args.length != 3)
                        throw new IllegalArgumentException("Use /refit preview <from> <to>.");
                    plan = RefitPlanner.preview(ctx, first, second, args[1], args[2]);
                } else
                    plan =
                            RoadPlanner.preview(
                                    ctx, first, second, Arrays.copyOfRange(args, 1, args.length));
                previews.put(
                        name,
                        new Preview(
                                ctx.dimension(),
                                first,
                                second,
                                plan,
                                System.currentTimeMillis() + 300_000));
                plan.markers(ctx::show);
                return plan.edits().isEmpty()
                        ? List.of(plan.summary())
                        : List.of(
                                plan.summary(),
                                "Use /"
                                        + name
                                        + " apply within five minutes. /undo reverses the edit.");
            case "skipped":
            case "apply":
                Preview preview = previews.get(name);
                if (preview == null || preview.expires < System.currentTimeMillis()) {
                    previews.remove(name);
                    throw new IllegalArgumentException("Run /" + name + " preview first.");
                }
                if (verb.equals("skipped") && refit) {
                    if (args.length > 2)
                        throw new IllegalArgumentException("Use /refit skipped [page].");
                    try {
                        return preview.plan.skippedPage(
                                args.length == 2 ? Integer.parseInt(args[1]) : 1);
                    } catch (NumberFormatException e) {
                        throw new IllegalArgumentException("The page must be a number.");
                    }
                }
                if (!verb.equals("apply") || args.length != 1)
                    throw new IllegalArgumentException("Use /" + name + " apply.");
                if (!preview.world.equals(ctx.dimension())
                        || !preview.first.equals(ctx.first())
                        || !preview.second.equals(ctx.second())) {
                    throw new IllegalArgumentException("The selection changed. Preview again.");
                }
                preview.plan.validate(ctx);
                ctx.apply(preview.plan);
                previews.remove(name);
                return List.of("Changed " + preview.plan.edits().size() + " blocks.");
            default:
                throw new IllegalArgumentException("Use /" + name + " help.");
        }
    }

    public static List<String> suggestions(
            String name, String[] args, java.util.function.Function<String, List<String>> blocks) {
        boolean refit = name.equals("refit");
        String last = args.length == 0 ? "" : args[args.length - 1].toLowerCase(Locale.ROOT);
        List<String> options;
        if (args.length <= 1)
            options =
                    refit
                            ? List.of("preview", "apply", "cancel", "skipped", "help")
                            : List.of("preview", "apply", "cancel", "help");
        else if (args[0].equals("skipped") && args.length == 2) options = List.of("1");
        else if (!args[0].equals("preview")) options = List.of();
        else if (refit && args.length <= 3) {
            var names =
                    new TreeSet<String>(
                            List.of(
                                    "oak",
                                    "spruce",
                                    "stone",
                                    "poplar",
                                    "blue_concrete",
                                    "stone_bricks"));
            names.addAll(blocks.apply(last));
            options = new ArrayList<>(names);
        } else if (!refit && (last.startsWith("surface:") || last.startsWith("retaining:"))) {
            String prefix = last.substring(0, last.indexOf(':') + 1);
            options =
                    blocks.apply(last.substring(prefix.length())).stream()
                            .map(key -> prefix + key)
                            .toList();
        } else
            options =
                    refit
                            ? List.of()
                            : List.of(
                                    "width:5",
                                    "slope:4",
                                    "radius:3",
                                    "cut:8",
                                    "fill:8",
                                    "wallheight:8",
                                    "surface:gravel",
                                    "retaining:stone_bricks");
        return options.stream().filter(s -> s.startsWith(last)).limit(100).toList();
    }
}
