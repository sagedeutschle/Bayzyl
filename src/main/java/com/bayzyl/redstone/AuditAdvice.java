package com.bayzyl.redstone;

import java.util.ArrayList;
import java.util.List;
import java.util.Map;

/** Optional additions and timing tradeoffs for the captured machine. Never proposes a world edit for execution. */
public final class AuditAdvice {
    private AuditAdvice() {
    }

    public static List<AuditFinding> suggest(RedstoneAuditSnapshot snapshot) {
        List<AuditFinding> ideas = new ArrayList<>();
        for (Map.Entry<AuditPosition, AuditCell> entry : snapshot.cells().entrySet()) {
            AuditPosition position = entry.getKey();
            AuditCell repeater = entry.getValue();
            if (!snapshot.inSelection(position) || repeater.kind() != AuditCell.AuditKind.REPEATER
                    || !Boolean.TRUE.equals(DirectionalComponentDetector.inputOk(snapshot, position, repeater))) {
                continue;
            }
            AuditPosition output = position.relative(repeater.outputSide());
            if (!snapshot.inSelection(output)) {
                continue;
            }
            AuditCell next = snapshot.at(output);
            if (next.isEmpty()) {
                ideas.add(new AuditFinding(output, AuditConfidence.HIGH, AuditSeverity.ADVISORY,
                        "output-indicator", "Add an output indicator",
                        "The repeater at " + position + " has an input and faces this empty space.",
                        "Place a redstone lamp here to see when the repeater turns on."));
            } else if (next.kind() == AuditCell.AuditKind.REPEATER && next.facing() == repeater.facing()
                    && Topology.clearDiodeSides(snapshot, position, repeater)
                    && Topology.clearDiodeSides(snapshot, output, next)) {
                ideas.add(new AuditFinding(output, AuditConfidence.MEDIUM, AuditSeverity.ADVISORY,
                        "repeater-latency", "Review delay in a repeater pair",
                        "The repeater at " + position + " feeds this repeater directly.",
                        "If the extra delay and pulse shaping are unnecessary, try dust here. Check the downstream range and timing."));
            }
        }
        return ideas.stream().sorted().limit(RedstoneAuditService.MAX_FINDINGS).toList();
    }
}
