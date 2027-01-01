package com.bayzyl.redstone;

import com.bayzyl.ChatOutput;
import com.bayzyl.SuggestionUtil;
import com.bayzyl.redstone.RedstoneAuditSnapshotFactory.Capture;
import org.bukkit.command.CommandSender;
import org.bukkit.entity.Player;

import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.ConcurrentHashMap;

/**
 * Runs selection audits and suggestions. Only an explicit fix of a numbered result requests a world edit.
 */
public final class RedstoneAuditCommand {
    public static final int PAGE_SIZE = 8;
    private static final String ROOT = "/redstoneaudit";

    /** Captures the caller's selection, or explains why it can't. */
    @FunctionalInterface
    public interface SelectionCapture {
        Capture capture(Player player);
    }

    /** Applies one freshly validated repair, returning a refusal or null on success. */
    @FunctionalInterface
    public interface RepairSink {
        String apply(Player player, UUID worldId, AuditRepair repair);
    }

    /** Where temporary, per-player highlights go. */
    public interface MarkerSink {
        MarkerSink NONE = new MarkerSink() {
            @Override
            public void show(Player player, List<AuditFinding> findings, UUID worldId) {
            }

            @Override
            public void clear(UUID playerId) {
            }
        };

        /** {@code worldId} is the world the findings were captured in (null if unknown). */
        void show(Player player, List<AuditFinding> findings, UUID worldId);

        void clear(UUID playerId);
    }

    private final RedstoneAuditService service;
    private final SelectionCapture capture;
    private final MarkerSink markers;
    private final RepairSink repairs;
    private final Map<UUID, Report> reports = new ConcurrentHashMap<>();

    private record Report(UUID worldId, AuditPosition min, AuditPosition max,
                          List<AuditFinding> findings, Map<AuditFinding, AuditRepair> repairs) {
    }

    public RedstoneAuditCommand(RedstoneAuditService service, SelectionCapture capture, MarkerSink markers) {
        this(service, capture, markers, (player, world, repair) -> "Repairs are unavailable.");
    }

    public RedstoneAuditCommand(RedstoneAuditService service, SelectionCapture capture, MarkerSink markers,
                                RepairSink repairs) {
        this.service = service;
        this.capture = capture;
        this.markers = markers;
        this.repairs = repairs;
    }

    /** {@code args} are the arguments after {@code /redstoneaudit} (or after {@code /bzl audit}). */
    public boolean handle(CommandSender sender, String[] args) {
        if (!(sender instanceof Player player)) {
            ChatOutput.send(sender, "&cPlayers only.");
            return true;
        }
        String action = args.length == 0 ? "" : args[0].toLowerCase(Locale.ROOT);
        switch (action) {
            case "" -> run(player);
            case "clear" -> {
                markers.clear(player.getUniqueId());
                ChatOutput.send(player, "&7Cleared your redstone audit markers.");
            }
            case "show" -> show(player, args);
            case "page" -> page(player, args);
            case "fix" -> fix(player, args);
            case "suggest" -> suggest(player, args);
            default -> ChatOutput.send(player, "&7Usage: &f" + ROOT + " &7[clear | show <n> | page <n> | fix <n> | suggest [page]]");
        }
        return true;
    }

    public List<String> suggest(String[] args) {
        return SuggestionUtil.redstoneAuditSuggestions(args);
    }

    public List<String> completions(CommandSender sender, String[] args) {
        if (args.length != 2 || !(sender instanceof Player player)) {
            return suggest(args);
        }
        Report report = reports.get(player.getUniqueId());
        if (report == null) {
            return List.of();
        }
        String action = args[0].toLowerCase(Locale.ROOT);
        int count = switch (action) {
            case "fix", "show" -> report.findings().size();
            case "page" -> pages(report.findings());
            default -> 0;
        };
        List<String> choices = new ArrayList<>();
        for (int index = 0; index < count; index++) {
            String number = Integer.toString(index + 1);
            if (number.startsWith(args[1]) && (!action.equals("fix") || report.repairs().containsKey(report.findings().get(index)))) {
                choices.add(number);
            }
        }
        return choices;
    }

    /** Forget a player's results (on quit). */
    public void forget(UUID playerId) {
        reports.remove(playerId);
        markers.clear(playerId);
    }

    private void run(Player player) {
        Capture captured = capture.capture(player);
        if (captured.refusal() != null) {
            forget(player.getUniqueId());
            ChatOutput.send(player, "&c" + captured.refusal());
            return;
        }
        RedstoneAuditSnapshot snapshot = captured.snapshot();
        List<AuditFinding> findings = service.audit(snapshot);
        Map<AuditFinding, AuditRepair> plans = new HashMap<>();
        for (AuditFinding finding : findings) {
            AuditRepair.forFinding(snapshot, finding).ifPresent(plan -> plans.put(finding, plan));
        }
        Report report = new Report(captured.worldId(), snapshot.min(), snapshot.max(), findings, Map.copyOf(plans));
        reports.put(player.getUniqueId(), report);
        if (findings.isEmpty()) {
            markers.clear(player.getUniqueId());
            ChatOutput.send(player, "&aNo likely wiring faults found in this selection.");
            ChatOutput.send(player, "&7For possible additions or timing improvements, use &f" + ROOT + " suggest&7.");
            return;
        }
        markers.show(player, findings, captured.worldId());
        render(player, report, 1);
    }

    private void render(Player player, Report report, int page) {
        List<AuditFinding> findings = report.findings();
        int pages = pages(findings);
        ChatOutput.send(player, "&6Redstone audit: &f" + findings.size() + "&6 likely fault(s), most likely first"
                + (pages > 1 ? " &7(page " + page + "/" + pages + ")" : ""));
        int from = (page - 1) * PAGE_SIZE;
        int to = Math.min(findings.size(), from + PAGE_SIZE);
        for (int index = from; index < to; index++) {
            AuditFinding finding = findings.get(index);
            int number = index + 1;
            ChatOutput.clickableRail(player,
                    "&f#" + number + " " + colour(finding.confidence()) + finding.confidence().name() + " &7— &f"
                            + finding.title() + " &7(" + finding.position() + ")"
                            + (report.repairs().containsKey(finding) ? " &a[fix available]" : ""),
                    ROOT + " show " + number,
                    finding.pattern() + "\nLikely fix: " + finding.suggestion() + "\nClick to highlight it.");
        }
        if (page < pages) {
            ChatOutput.send(player, "&7More: &f" + ROOT + " page " + (page + 1));
        }
        ChatOutput.send(player, "&7Click a result for details. &f" + ROOT + " suggest&7 lists possible additions and optimizations.");
    }

    private void show(Player player, String[] args) {
        Report report = reports.get(player.getUniqueId());
        if (report == null || report.findings().isEmpty()) {
            ChatOutput.send(player, "&cRun " + ROOT + " on a selected machine first.");
            return;
        }
        List<AuditFinding> findings = report.findings();
        Integer number = number(args);
        if (number == null || number < 1 || number > findings.size()) {
            ChatOutput.send(player, "&cPick a result between 1 and " + findings.size() + ".");
            return;
        }
        AuditFinding finding = findings.get(number - 1);
        markers.show(player, List.of(finding), report.worldId());
        ChatOutput.send(player, "&f#" + number + " " + colour(finding.confidence()) + finding.confidence().name()
                + " &7— &f" + finding.title());
        ChatOutput.send(player, "&7" + finding.position());
        ChatOutput.send(player, "&7" + finding.pattern());
        ChatOutput.send(player, "&7Likely fix: &f" + finding.suggestion());
        AuditRepair repair = report.repairs().get(finding);
        if (repair != null) {
            ChatOutput.send(player, "&a" + repair.description() + " &f" + ROOT + " fix " + number);
        }
    }

    private void page(Player player, String[] args) {
        Report report = reports.get(player.getUniqueId());
        if (report == null || report.findings().isEmpty()) {
            ChatOutput.send(player, "&cRun " + ROOT + " on a selected machine first.");
            return;
        }
        List<AuditFinding> findings = report.findings();
        Integer page = number(args);
        if (page == null || page < 1 || page > pages(findings)) {
            ChatOutput.send(player, "&cPick a page between 1 and " + pages(findings) + ".");
            return;
        }
        render(player, report, page);
    }

    private void fix(Player player, String[] args) {
        Report report = reports.get(player.getUniqueId());
        Integer number = number(args);
        if (report == null || args.length != 2 || number == null || number < 1 || number > report.findings().size()) {
            ChatOutput.send(player, "&cRun " + ROOT + ", then use " + ROOT + " fix <result number>.");
            return;
        }
        AuditFinding finding = report.findings().get(number - 1);
        AuditRepair plan = report.repairs().get(finding);
        if (plan == null) {
            ChatOutput.send(player, "&7Manual change required. " + finding.suggestion());
            return;
        }
        if (report.worldId() == null || !report.worldId().equals(player.getWorld().getUID())) {
            ChatOutput.send(player, "&cReturn to the audited world and run " + ROOT + " again.");
            return;
        }
        Capture fresh = capture.capture(player);
        if (fresh.refusal() != null) {
            forget(player.getUniqueId());
            ChatOutput.send(player, "&c" + fresh.refusal());
            return;
        }
        RedstoneAuditSnapshot snapshot = fresh.snapshot();
        if (!report.worldId().equals(fresh.worldId()) || !report.min().equals(snapshot.min())
                || !report.max().equals(snapshot.max()) || AuditRepair.forFinding(snapshot, finding).filter(plan::equals).isEmpty()) {
            forget(player.getUniqueId());
            ChatOutput.send(player, "&cThe selection or circuit changed. Run " + ROOT + " again.");
            return;
        }
        String refusal = repairs.apply(player, fresh.worldId(), plan);
        if (refusal != null) {
            ChatOutput.send(player, "&c" + refusal);
            return;
        }
        forget(player.getUniqueId());
        ChatOutput.send(player, "&aTurned the repeater at " + plan.position() + " toward the lamp. &f/undo &arestores it.");
    }

    private void suggest(Player player, String[] args) {
        Integer page = args.length == 1 ? Integer.valueOf(1) : number(args);
        if (args.length > 2 || page == null || page < 1) {
            ChatOutput.send(player, "&7Usage: &f" + ROOT + " suggest [page]");
            return;
        }
        Capture captured = capture.capture(player);
        if (captured.refusal() != null) {
            ChatOutput.send(player, "&c" + captured.refusal());
            return;
        }
        List<AuditFinding> ideas = AuditAdvice.suggest(captured.snapshot());
        if (ideas.isEmpty()) {
            ChatOutput.send(player, "&7No indicator locations or repeater pairs to review in this selection.");
            return;
        }
        int pages = pages(ideas);
        if (page > pages) {
            ChatOutput.send(player, "&cPick a suggestion page between 1 and " + pages + ".");
            return;
        }
        ChatOutput.send(player, "&6Circuit suggestions &7(" + page + "/" + pages + ")");
        int from = (page - 1) * PAGE_SIZE;
        for (AuditFinding idea : ideas.subList(from, Math.min(from + PAGE_SIZE, ideas.size()))) {
            ChatOutput.send(player, "&f" + idea.title() + " &7(" + idea.position() + "). " + idea.suggestion());
        }
        if (page < pages) {
            ChatOutput.send(player, "&7More: &f" + ROOT + " suggest " + (page + 1));
        }
    }

    private static int pages(List<AuditFinding> findings) {
        return Math.max(1, (findings.size() + PAGE_SIZE - 1) / PAGE_SIZE);
    }

    private static Integer number(String[] args) {
        if (args.length < 2) {
            return null;
        }
        try {
            return Integer.parseInt(args[1]);
        } catch (NumberFormatException exception) {
            return null;
        }
    }

    private static String colour(AuditConfidence confidence) {
        return switch (confidence) {
            case HIGH -> "&c";
            case MEDIUM -> "&6";
            case LOW -> "&e";
        };
    }
}
