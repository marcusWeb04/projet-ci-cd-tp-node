import { afterEach, describe, it, expect, beforeEach, vi } from "vitest";
import { rateLimiter, clearRateLimitStore } from "../../packages/framework/src/middleware/rate-limiter.ts";
import { createMockContext } from "./helpers.ts";

describe("Rate Limiter", () => {
  beforeEach(() => {
    clearRateLimitStore();
    vi.useFakeTimers();
  });
  afterEach(() => {
    clearRateLimitStore();
    vi.useRealTimers();
  });

  it("passes through when disabled", async () => {
    const middleware = rateLimiter({ enabled: false, maxRequests: 1, windowSeconds: 60 });
    const ctx = createMockContext();
    const next = vi.fn();

    await middleware(ctx, next);

    expect(next).toHaveBeenCalled();
  });

  it("allows requests within limit", async () => {
    const middleware = rateLimiter({ enabled: true, maxRequests: 3, windowSeconds: 60 });
    const ctx = createMockContext();
    const next = vi.fn();

    await middleware(ctx, next);

    expect(next).toHaveBeenCalled();
    expect(ctx.res.getHeader("X-RateLimit-Limit")).toBe("3");
    expect(ctx.res.getHeader("X-RateLimit-Remaining")).toBe("2");
  });

  it("blocks requests exceeding limit with 429", async () => {
    const middleware = rateLimiter({ enabled: true, maxRequests: 2, windowSeconds: 60 });
    const ctx1 = createMockContext();
    const ctx2 = createMockContext();
    const ctx3 = createMockContext();
    const next = vi.fn();

    await middleware(ctx1, next);
    await middleware(ctx2, next);

    await expect(middleware(ctx3, next)).rejects.toThrow("Too many requests");
    expect(ctx3.res.getHeader("Retry-After")).toBeDefined();
  });

  it("sets rate limit headers", async () => {
    const middleware = rateLimiter({ enabled: true, maxRequests: 5, windowSeconds: 60 });
    const ctx = createMockContext();
    const next = vi.fn();

    await middleware(ctx, next);

    expect(ctx.res.getHeader("X-RateLimit-Limit")).toBe("5");
    expect(ctx.res.getHeader("X-RateLimit-Remaining")).toBe("4");
    expect(ctx.res.getHeader("X-RateLimit-Reset")).toBeDefined();
  });

  it("cleans up expired timestamps via timer", async () => {
    const middleware = rateLimiter({ enabled: true, maxRequests: 2, windowSeconds: 1 });
    const ctx1 = createMockContext();
    const ctx2 = createMockContext();
    const ctx3 = createMockContext();
    const next = vi.fn();

    await middleware(ctx1, next);
    await middleware(ctx2, next);

    await expect(middleware(ctx3, next)).rejects.toThrow();

    vi.advanceTimersByTime(1100);

    await middleware(ctx3, next);
    expect(next).toHaveBeenCalledTimes(3);
  });

  it("keeps the rate-limit entry while another timestamp remains active", async () => {
    const middleware = rateLimiter({ enabled: true, maxRequests: 3, windowSeconds: 1 });
    const first = createMockContext();
    const second = createMockContext();
    first.req.socket.remoteAddress = "shared-ip";
    second.req.socket.remoteAddress = "shared-ip";

    await middleware(first, vi.fn());
    vi.advanceTimersByTime(500);
    await middleware(second, vi.fn());
    vi.advanceTimersByTime(500);

    expect(second.res.getHeader("X-RateLimit-Remaining")).toBe("1");
  });

  it("handles unknown IP", async () => {
    const middleware = rateLimiter({ enabled: true, maxRequests: 1, windowSeconds: 60 });
    const ctx = createMockContext();
    ctx.req.socket.remoteAddress = undefined;
    const next = vi.fn();

    await middleware(ctx, next);

    expect(next).toHaveBeenCalled();
  });

  it("clearRateLimitStore clears all data", async () => {
    const middleware = rateLimiter({ enabled: true, maxRequests: 1, windowSeconds: 60 });
    const ctx = createMockContext();
    const next = vi.fn();

    await middleware(ctx, next);
    clearRateLimitStore();

    await middleware(ctx, next);
    expect(next).toHaveBeenCalledTimes(2);
  });
});
