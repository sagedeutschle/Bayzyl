package com.bayzyl.planning.phases;

import com.bayzyl.planning.phases.PhasePlanner.*;

import java.util.*;

public final class PhaseView {
    private static final int ROWS = 7, OUTLINE_BLOCKS = 24;
    public static final String HELP =
            "/buildphases [list [page] | materials <phase|all> [page] | show <phase> [page] |"
                + " outline <phase> [page] [at <x> <y> <z>] | issues [page] | clear]";

    public record Point(double x, double y, double z) {}

    public record Request(String action, int phase, int page, Pos anchor) {}

    public interface Output {
        void line(String message);

        void outline(List<Point> points);
    }

    public static Request parse(String[] args) {
        String action = args.length == 0 ? "list" : args[0].toLowerCase(Locale.ROOT);
        int phase = 0, page = 1, i = 1;
        boolean phased = Set.of("materials", "show", "outline").contains(action);
        if (!phased && !Set.of("list", "issues", "help", "clear").contains(action))
            throw new IllegalArgumentException(HELP);
        if (phased) {
            if (i >= args.length) throw new IllegalArgumentException(HELP);
            if (!action.equals("materials") || !args[i].equalsIgnoreCase("all"))
                phase = positive(args[i], "phase");
            i++;
        }
        if (i < args.length
                && !args[i].equalsIgnoreCase("at")
                && !Set.of("clear", "help").contains(action)) page = positive(args[i++], "page");
        Pos anchor = null;
        if (action.equals("outline")
                && i < args.length
                && args[i].equalsIgnoreCase("at")
                && args.length == i + 4) {
            try {
                anchor =
                        new Pos(
                                Integer.parseInt(args[i + 1]),
                                Integer.parseInt(args[i + 2]),
                                Integer.parseInt(args[i + 3]));
            } catch (NumberFormatException bad) {
                throw new IllegalArgumentException("Use integer block coordinates after at.");
            }
            i += 4;
        }
        if (i < args.length) throw new IllegalArgumentException(HELP);
        return new Request(action, phase, page, anchor);
    }

    public static List<String> suggest(String[] args) {
        List<String> values =
                switch (args.length) {
                    case 0, 1 ->
                            List.of(
                                    "list",
                                    "materials",
                                    "show",
                                    "outline",
                                    "issues",
                                    "clear",
                                    "help");
                    case 2 ->
                            args[0].equalsIgnoreCase("materials")
                                    ? List.of("all", "1")
                                    : Set.of("show", "outline", "issues", "list").contains(args[0])
                                            ? List.of("1")
                                            : List.of();
                    case 3 ->
                            args[0].equalsIgnoreCase("outline")
                                    ? List.of("1", "at")
                                    : Set.of("materials", "show").contains(args[0])
                                            ? List.of("1")
                                            : List.of();
                    case 4 ->
                            args[0].equalsIgnoreCase("outline") && !args[2].equalsIgnoreCase("at")
                                    ? List.of("at")
                                    : List.of();
                    default -> List.of();
                };
        String prefix = args.length == 0 ? "" : args[args.length - 1].toLowerCase(Locale.ROOT);
        return values.stream().filter(v -> v.startsWith(prefix)).toList();
    }

    private static int positive(String input, String label) {
        try {
            int n = Integer.parseInt(input);
            if (n >= 1) return n;
        } catch (NumberFormatException ignored) {
        }
        throw new IllegalArgumentException("Choose a positive " + label + " number.");
    }

    private static int start(int page, int size, int per) {
        int pages = Math.max(1, (size + per - 1) / per);
        if (page > pages)
            throw new IllegalArgumentException("Choose a page between 1 and " + pages + ".");
        return (page - 1) * per;
    }

    public static void render(Plan plan, Pos min, Request request, Output out) {
        if (request.phase > plan.stages().size())
            throw new IllegalArgumentException(
                    "There is no phase " + request.phase + ". Run /buildphases list.");
        Stage stage = request.phase == 0 ? null : plan.stages().get(request.phase - 1);
        switch (request.action) {
            case "list" -> {
                int offset = start(request.page, plan.stages().size(), ROWS);
                out.line(
                        plan.stages().size()
                                + " construction phases. "
                                + plan.issues().size()
                                + " manual steps. Phase 1 uses existing terrain outside the"
                                + " selection.");
                for (int i = offset; i < Math.min(offset + ROWS, plan.stages().size()); i++) {
                    Stage s = plan.stages().get(i);
                    out.line(
                            "Phase "
                                    + (i + 1)
                                    + " — "
                                    + s.placements()
                                    + " placements, "
                                    + s.materials().size()
                                    + " item types. /buildphases show "
                                    + (i + 1));
                }
                if (plan.stages().size() > offset + ROWS)
                    out.line("/buildphases list " + (request.page + 1));
                if (!plan.issues().isEmpty()) out.line("/buildphases issues");
            }
            case "issues" -> {
                int offset = start(request.page, plan.issues().size(), ROWS);
                out.line(
                        "Manual steps — "
                                + plan.issues().size()
                                + ". These positions are excluded from the shopping list.");
                plan.issues().stream().skip(offset).limit(ROWS).forEach(out::line);
                if (offset + ROWS < plan.issues().size())
                    out.line("/buildphases issues " + (request.page + 1));
            }
            case "materials" -> {
                var materials = stage == null ? plan.materials() : stage.materials();
                int offset = start(request.page, materials.size(), ROWS);
                out.line(
                        (stage == null ? "All planned phases" : "Phase " + request.phase)
                                + " — shopping list. Stock containers, add water and configure"
                                + " blocks separately.");
                materials.entrySet().stream()
                        .skip(offset)
                        .limit(ROWS)
                        .forEach(e -> out.line(e.getValue() + " × " + e.getKey()));
                if (offset + ROWS < materials.size())
                    out.line(
                            "/buildphases materials "
                                    + (stage == null ? "all" : request.phase)
                                    + " "
                                    + (request.page + 1));
            }
            case "show", "outline" -> {
                Set<Pos> occupied = new HashSet<>(stage.positions());
                List<Pos> boundary =
                        stage.positions().stream()
                                .filter(
                                        p ->
                                                Arrays.stream(Face.values())
                                                        .anyMatch(
                                                                d ->
                                                                        !occupied.contains(
                                                                                p.toward(d))))
                                .toList();
                int offset = start(request.page, boundary.size(), OUTLINE_BLOCKS);
                Pos target = request.anchor == null ? min : request.anchor;
                List<Point> points =
                        outline(
                                boundary.subList(
                                        offset, Math.min(offset + OUTLINE_BLOCKS, boundary.size())),
                                min,
                                target);
                out.outline(points);
                out.line(
                        "Phase "
                                + request.phase
                                + " — "
                                + stage.placements()
                                + " placements. Private outline page "
                                + request.page
                                + "/"
                                + Math.max(
                                        1, (boundary.size() + OUTLINE_BLOCKS - 1) / OUTLINE_BLOCKS)
                                + " for 20 seconds.");
                if (request.action.equals("show")) {
                    stage.materials().entrySet().stream()
                            .limit(ROWS)
                            .forEach(e -> out.line(e.getValue() + " × " + e.getKey()));
                    if (stage.materials().size() > ROWS)
                        out.line("/buildphases materials " + request.phase + " 2");
                }
                if (offset + OUTLINE_BLOCKS < boundary.size())
                    out.line(
                            "/buildphases outline "
                                    + request.phase
                                    + " "
                                    + (request.page + 1)
                                    + (request.anchor == null ? "" : " at " + target));
            }
            default -> throw new IllegalArgumentException(HELP);
        }
    }

    /**
     * Inset cube corners and edge midpoints keep neighboring outlines legible against the original
     * build.
     */
    private static List<Point> outline(List<Pos> blocks, Pos min, Pos target) {
        List<Point> points = new ArrayList<>(blocks.size() * 20);
        for (Pos p : blocks) {
            double x = (double) target.x() + p.x() - min.x(),
                    y = (double) target.y() + p.y() - min.y(),
                    z = (double) target.z() + p.z() - min.z();
            for (double dx : new double[] {0.02, 0.5, 0.98})
                for (double dy : new double[] {0.02, 0.5, 0.98})
                    for (double dz : new double[] {0.02, 0.5, 0.98}) {
                        if ((dx == 0.5 ? 1 : 0) + (dy == 0.5 ? 1 : 0) + (dz == 0.5 ? 1 : 0) <= 1)
                            points.add(new Point(x + dx, y + dy, z + dz));
                    }
        }
        return List.copyOf(points);
    }

    private PhaseView() {}
}
