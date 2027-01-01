package com.bayzyl.blender.server;

import java.util.function.LongSupplier;

/** Lets a sender burst, then holds it to a steady rate. */
final class MessageBudget {
    private final double perNano;
    private final double burst;
    private final LongSupplier clock;
    private double available;
    private long lastRefill;

    MessageBudget(double perSecond, double burst, LongSupplier clock) {
        this.perNano = perSecond / 1_000_000_000.0;
        this.burst = burst;
        this.clock = clock;
        this.available = burst;
        this.lastRefill = clock.getAsLong();
    }

    boolean spend() {
        long now = clock.getAsLong();
        available = Math.min(burst, available + (now - lastRefill) * perNano);
        lastRefill = now;
        // Tolerates the rounding left over from adding up fractions of a message.
        if (available < 1 - 1e-9) {
            return false;
        }
        available -= 1;
        return true;
    }
}
