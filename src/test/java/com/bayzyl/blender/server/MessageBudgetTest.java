package com.bayzyl.blender.server;

import org.junit.jupiter.api.Test;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

final class MessageBudgetTest {
    @Test
    void aBurstIsAllowedThenItSlowsToTheSteadyRate() {
        long[] now = {0};
        MessageBudget budget = new MessageBudget(10, 5, () -> now[0]);
        for (int i = 0; i < 5; i++) {
            assertTrue(budget.spend());
        }
        assertFalse(budget.spend());

        now[0] += 100_000_000L; // a tenth of a second buys one more
        assertTrue(budget.spend());
        assertFalse(budget.spend());

        now[0] += 60_000_000_000L; // a long rest never buys more than one burst
        int allowed = 0;
        while (budget.spend()) {
            allowed++;
        }
        assertEquals(5, allowed);
    }
}
