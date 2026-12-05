package dev.creesch.util;

import java.util.ArrayDeque;
import java.util.Deque;

public final class RateLimiter {

    private final int maxPerSecond;
    private final Deque<Long> hits = new ArrayDeque<>();

    public RateLimiter(int maxPerSecond) {
        this.maxPerSecond = Math.max(1, maxPerSecond);
    }

    public synchronized boolean tryAcquire() {
        long now = System.currentTimeMillis();
        while (!hits.isEmpty() && now - hits.peekFirst() >= 1000L) {
            hits.removeFirst();
        }
        if (hits.size() >= maxPerSecond) {
            return false;
        }
        hits.addLast(now);
        return true;
    }
}
