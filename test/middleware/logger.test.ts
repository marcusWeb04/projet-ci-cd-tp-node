import { describe, it, expect, vi } from "vitest";
import { logger } from "../../packages/framework/src/middleware/logger.ts";
import { createMockContext } from "./helpers.ts";

describe("Logger", () => {
  it("passes through when disabled", async () => {
    const log = vi.fn();
    const middleware = logger({ enabled: false, log });
    const ctx = createMockContext();
    const next = vi.fn();

    await middleware(ctx, next);

    expect(next).toHaveBeenCalled();
    expect(log).not.toHaveBeenCalled();
  });

  it("logs request information", async () => {
    const log = vi.fn();
    const middleware = logger({ enabled: true, log });
    const ctx = createMockContext();
    ctx.req.method = "GET";
    ctx.req.url = "/test";
    ctx.req.headers["user-agent"] = "TestAgent";
    ctx.req.socket.remoteAddress = "127.0.0.1";
    ctx.routeName = "test.route";
    ctx.res.statusCode = 200;

    const next = vi.fn();

    await middleware(ctx, next);

    expect(log).toHaveBeenCalledWith(
      expect.stringContaining("GET /test 200")
    );
    expect(log).toHaveBeenCalledWith(
      expect.stringContaining("Route: test.route")
    );
    expect(log).toHaveBeenCalledWith(
      expect.stringContaining("IP: 127.0.0.1")
    );
    expect(log).toHaveBeenCalledWith(
      expect.stringContaining("UA: TestAgent")
    );
  });

  it("uses x-forwarded-for header for IP", async () => {
    const log = vi.fn();
    const middleware = logger({ enabled: true, log });
    const ctx = createMockContext();
    ctx.req.headers["x-forwarded-for"] = "192.168.1.1, 10.0.0.1";

    await middleware(ctx, vi.fn());

    expect(log).toHaveBeenCalledWith(
      expect.stringContaining("IP: 192.168.1.1")
    );
  });

  it("handles missing user-agent", async () => {
    const log = vi.fn();
    const middleware = logger({ enabled: true, log });
    const ctx = createMockContext();
    delete ctx.req.headers["user-agent"];

    await middleware(ctx, vi.fn());

    expect(log).toHaveBeenCalledWith(
      expect.stringContaining("UA: -")
    );
  });

  it("uses 'unmatched' when no route name", async () => {
    const log = vi.fn();
    const middleware = logger({ enabled: true, log });
    const ctx = createMockContext();

    await middleware(ctx, vi.fn());

    expect(log).toHaveBeenCalledWith(
      expect.stringContaining("Route: unmatched")
    );
  });

  it("logs even when error occurs", async () => {
    const log = vi.fn();
    const middleware = logger({ enabled: true, log });
    const ctx = createMockContext();
    ctx.res.statusCode = 500;

    const next = vi.fn().mockRejectedValue(new Error("Test error"));

    await expect(middleware(ctx, next)).rejects.toThrow();

    expect(log).toHaveBeenCalled();
    expect(log).toHaveBeenCalledWith(
      expect.stringContaining("500")
    );
  });

  it("measures duration", async () => {
    const log = vi.fn();
    const middleware = logger({ enabled: true, log });
    const ctx = createMockContext();

    const next = vi.fn().mockImplementation(async () => {
      await new Promise((resolve) => setTimeout(resolve, 50));
    });

    await middleware(ctx, next);

    expect(log).toHaveBeenCalledWith(
      expect.stringMatching(/\d+ms/)
    );
  });
});
