/**
 * Fixed-window limiter held in process memory.
 *
 * This is deliberately simple: the free tier runs one Node process per region and
 * the only thing worth protecting is an optional paid LLM key. A multi-instance
 * deployment should move this to the platform's KV store; the interface stays the
 * same. Keys never leave the server.
 */
export interface RateLimitResult {
  ok: boolean;
  remaining: number;
  retryAfterSeconds: number;
}

interface Bucket {
  used: number;
  resetAt: number;
}

const buckets = new Map<string, Bucket>();
let lastSweep = 0;

function sweep(now: number) {
  if (now - lastSweep < 60_000) return;
  lastSweep = now;
  buckets.forEach((bucket, key) => {
    if (bucket.resetAt <= now) buckets.delete(key);
  });
}

export function rateLimit(
  key: string,
  options: { limit: number; windowMs: number },
  now = Date.now(),
): RateLimitResult {
  sweep(now);
  const existing = buckets.get(key);
  if (!existing || existing.resetAt <= now) {
    buckets.set(key, { used: 1, resetAt: now + options.windowMs });
    return { ok: true, remaining: options.limit - 1, retryAfterSeconds: 0 };
  }
  if (existing.used >= options.limit) {
    return {
      ok: false,
      remaining: 0,
      retryAfterSeconds: Math.max(1, Math.ceil((existing.resetAt - now) / 1000)),
    };
  }
  existing.used += 1;
  return { ok: true, remaining: options.limit - existing.used, retryAfterSeconds: 0 };
}

/** Test helper: drop all buckets. */
export function resetRateLimits() {
  buckets.clear();
  lastSweep = 0;
}
