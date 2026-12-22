export const DEFAULT_CHAT_RATE_LIMIT = 5;
export const DEFAULT_CHAT_WINDOW_MS = 10_000;

const userTimestamps = new Map();

const pruneOldEntries = (timestamps, cutoff) =>
  timestamps.filter((timestamp) => timestamp > cutoff);

/**
 * Checks and records a chat attempt in a sliding window per user.
 * Enforces a maximum of 5 messages per user per 10 seconds by default.
 */
export const consumeChatRateLimit = (
  userId,
  { limit = DEFAULT_CHAT_RATE_LIMIT, windowMs = DEFAULT_CHAT_WINDOW_MS, now = Date.now() } = {}
) => {
  const key = String(userId);
  const cutoff = now - windowMs;
  const existing = userTimestamps.get(key) || [];
  const active = pruneOldEntries(existing, cutoff);

  if (active.length >= limit) {
    userTimestamps.set(key, active);
    const oldestActive = active[0];
    const retryAfterMs = Math.max(0, oldestActive + windowMs - now);
    return {
      allowed: false,
      remaining: 0,
      retryAfterMs,
    };
  }

  active.push(now);
  userTimestamps.set(key, active);

  // Opportunistic map hygiene to avoid unbounded memory growth
  if (userTimestamps.size > 5000) {
    for (const [entryKey, entryTimestamps] of userTimestamps.entries()) {
      const stillActive = pruneOldEntries(entryTimestamps, cutoff);
      if (stillActive.length === 0) {
        userTimestamps.delete(entryKey);
      } else {
        userTimestamps.set(entryKey, stillActive);
      }
    }
  }

  return {
    allowed: true,
    remaining: limit - active.length,
    retryAfterMs: 0,
  };
};

export const resetChatRateLimits = () => {
  userTimestamps.clear();
};
