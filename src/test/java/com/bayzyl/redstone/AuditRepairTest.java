package com.bayzyl.redstone;

import org.junit.jupiter.api.Test;

import java.util.List;
import java.util.Optional;

import static com.bayzyl.redstone.Layout.at;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;

class AuditRepairTest {
    static Layout backwards(int maxX) {
        return new Layout(maxX, 3, 3).floor(0, 1, 0, 4)
                .put(1, 1, 1, AuditCell.sourceBlock())
                .put(2, 1, 1, AuditCell.repeater(Side.EAST))
                .put(3, 1, 1, AuditCell.lamp());
    }

    private static final AuditFinding INPUT = new AuditFinding(at(2, 1, 1), AuditConfidence.HIGH,
            AuditSeverity.BREAKS, "repeater-input", "Input", "Backwards", "Rotate");

    @Test
    void isolatedBackwardsRepeaterCanBeTurnedTowardItsLamp() {
        RedstoneAuditSnapshot snapshot = backwards(4).build();
        AuditFinding finding = RedstoneAuditService.standard().audit(snapshot).stream()
                .filter(f -> f.detector().equals("repeater-input")).findFirst().orElseThrow();
        assertEquals(Optional.of(new AuditRepair(at(2, 1, 1), Side.EAST)), AuditRepair.forFinding(snapshot, finding));
    }

    @Test
    void otherReceiversSideCircuitsAlternateFeedsAndPartialSelectionsGetNoAutomaticEdit() {
        List<RedstoneAuditSnapshot> ambiguous = List.of(
                backwards(4).put(3, 1, 1, AuditCell.receiverBlock(true)).build(),
                backwards(4).put(2, 1, 2, AuditCell.repeater(Side.SOUTH)).build(),
                backwards(4).put(4, 1, 1, AuditCell.sourceBlock()).build(),
                backwards(4).put(1, 1, 1, Layout.eastWestDust()).build(),
                backwards(4).put(2, 1, 1, AuditCell.repeater(Side.WEST)).build(),
                backwards(2).build());
        for (RedstoneAuditSnapshot layout : ambiguous) {
            assertEquals(Optional.empty(), AuditRepair.forFinding(layout, INPUT));
        }
    }

    @Test
    void suggestionsNameTheActualEmptySlotAndTheSecondRepeaterInAPair() {
        Layout layout = new Layout(6, 3, 3).floor(0, 1, 0, 5)
                .put(1, 1, 1, AuditCell.sourceBlock())
                .put(2, 1, 1, AuditCell.repeater(Side.WEST))
                .put(3, 1, 1, AuditCell.repeater(Side.WEST));
        List<AuditFinding> ideas = AuditAdvice.suggest(layout.build());
        assertEquals(List.of("output-indicator", "repeater-latency"), ideas.stream().map(AuditFinding::detector).toList());
        assertEquals(List.of(at(4, 1, 1), at(3, 1, 1)), ideas.stream().map(AuditFinding::position).toList());
        layout.put(4, 1, 1, AuditCell.lamp()).put(3, 1, 2, AuditCell.repeater(Side.SOUTH));
        assertTrue(AuditAdvice.suggest(layout.build()).isEmpty());
    }
}
