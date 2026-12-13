import { Middleware } from "../http/context.ts";
import { HttpError } from "../http/errors.ts";
import { RateLimitConfig } from "../config/index.ts";


interface RateLimitEntry {
  timestamps: number[];
  timers: NodeJS.Timeout[];
}
const store = new Map<string, RateLimitEntry>();

export function rateLimiter(config: RateLimitConfig): Middleware {
  return async (ctx, next) => {
    if (!config.enabled) return next();

    const ip = ctx.req.socket.remoteAddress || "unknown";
    const now = Date.now();
    const windowMs = config.windowSeconds * 1000;
    const windowStart = now - windowMs;

    let entry = store.get(ip);
    if (!entry) {
      entry = { timestamps: [], timers: [] };
      store.set(ip, entry);
    }

    entry.timestamps = entry.timestamps.filter((ts) => ts > windowStart);

    if (entry.timestamps.length >= config.maxRequests) {
      const oldestInWindow = entry.timestamps[0];
      const retryAfterMs = oldestInWindow + windowMs - now;
      const retryAfterSec = Math.ceil(retryAfterMs / 1000);

      ctx.res.setHeader("Retry-After", String(retryAfterSec));
      throw new HttpError(429, "Too many requests");
    }

    entry.timestamps.push(now);

    const timer = setTimeout(() => {
      const currentEntry = store.get(ip);
      if (currentEntry) {
        currentEntry.timestamps = currentEntry.timestamps.filter((ts) => ts !== now);
        currentEntry.timers = currentEntry.timers.filter((t) => t !== timer);

        if (currentEntry.timestamps.length === 0) {
          store.delete(ip);
        }
      }
    }, windowMs);

    entry.timers.push(timer);

    const remaining = config.maxRequests - entry.timestamps.length;
    ctx.res.setHeader("X-RateLimit-Limit", String(config.maxRequests));
    ctx.res.setHeader("X-RateLimit-Remaining", String(Math.max(0, remaining)));
    ctx.res.setHeader("X-RateLimit-Reset", String(Math.ceil((now + windowMs) / 1000)));

    await next();
  };
}

// For testing: clear all rate limit data
export function clearRateLimitStore(): void {
  store.forEach((entry) => {
    entry.timers.forEach((timer) => clearTimeout(timer));
  });
  store.clear();
}
