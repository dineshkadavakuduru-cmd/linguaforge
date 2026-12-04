import { beforeEach, describe, expect, it } from "vitest";
import { rateLimit, resetRateLimits } from "@/lib/server/rate-limit";

describe("rate limiter", () => {
  beforeEach(() => resetRateLimits());

  it("allows up to the limit and then refuses with a retry time", () => {
    const start = 1_000_000;
    expect(rateLimit("a", { limit: 2, windowMs: 60_000 }, start).ok).toBe(true);
    expect(rateLimit("a", { limit: 2, windowMs: 60_000 }, start + 1).ok).toBe(true);
    const blocked = rateLimit("a", { limit: 2, windowMs: 60_000 }, start + 2);
    expect(blocked.ok).toBe(false);
    expect(blocked.retryAfterSeconds).toBeGreaterThan(0);
  });

  it("keeps identities in separate buckets", () => {
    const start = 2_000_000;
    rateLimit("user:1", { limit: 1, windowMs: 60_000 }, start);
    expect(rateLimit("user:1", { limit: 1, windowMs: 60_000 }, start + 1).ok).toBe(false);
    expect(rateLimit("user:2", { limit: 1, windowMs: 60_000 }, start + 1).ok).toBe(true);
  });

  it("resets after the window expires", () => {
    const start = 3_000_000;
    rateLimit("b", { limit: 1, windowMs: 1_000 }, start);
    expect(rateLimit("b", { limit: 1, windowMs: 1_000 }, start + 999).ok).toBe(false);
    expect(rateLimit("b", { limit: 1, windowMs: 1_000 }, start + 1_000).ok).toBe(true);
  });
});
