package com.bayzyl.redstone;

import java.util.Optional;

/** A single reversible edit for an isolated source, backwards repeater and lamp. */
public record AuditRepair(AuditPosition position, Side originalFacing) {
    public static Optional<AuditRepair> forFinding(RedstoneAuditSnapshot snapshot, AuditFinding finding) {
        AuditPosition position = finding.position();
        AuditCell repeater = snapshot.at(position);
        if (!finding.detector().equals("repeater-input") || !snapshot.inSelection(position)
                || repeater == null || repeater.kind() != AuditCell.AuditKind.REPEATER) {
            return Optional.empty();
        }
        AuditPosition lamp = position.relative(repeater.inputSide());
        AuditPosition source = position.relative(repeater.outputSide());
        if (!snapshot.inSelection(lamp) || !snapshot.inSelection(source)
                || snapshot.at(lamp).kind() != AuditCell.AuditKind.LAMP || !snapshot.at(source).source()
                || !Boolean.FALSE.equals(DirectionalComponentDetector.inputOk(snapshot, position, repeater))) {
            return Optional.empty();
        }
        if (!Topology.clearDiodeSides(snapshot, position, repeater)) {
            return Optional.empty();
        }
        return Optional.of(new AuditRepair(position, repeater.facing()));
    }

    public String description() {
        return "Turn the repeater output " + Topology.direction(originalFacing) + " toward the lamp.";
    }
}
