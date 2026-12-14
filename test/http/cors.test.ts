import { describe, expect, it, vi } from "vitest";
import { DEFAULT_CONFIG } from "../../packages/framework/src/config/default.ts";
import type { CorsConfig } from "../../packages/framework/src/config/types.ts";
import { cors } from "../../packages/framework/src/http/cors.ts";
import { createMockContext } from "../middleware/helpers.ts";

const config = (overrides: Partial<CorsConfig> = {}): CorsConfig => ({
  ...DEFAULT_CONFIG.cors,
  ...overrides,
});

describe("cors", () => {
  it("passes through when disabled or when no origin is supplied", async () => {
    const next = vi.fn(async () => {});
    await cors(config({ enabled: false }))(createMockContext(), next);
    await cors(config())(createMockContext(), next);
    expect(next).toHaveBeenCalledTimes(2);
  });

  it("allows configured origins and sets credential headers when enabled", async () => {
    const ctx = createMockContext();
    ctx.req.headers.origin = "http://localhost:5173";
    await cors(config({ allowCredentials: true }))(ctx, vi.fn(async () => {}));

    expect(ctx.res.getHeader("Access-Control-Allow-Origin")).toBe("http://localhost:5173");
    expect(ctx.res.getHeader("Access-Control-Allow-Credentials")).toBe("true");
    expect(ctx.res.getHeader("Vary")).toBe("Origin");
  });

  it("supports wildcard origins without credentials", async () => {
    const ctx = createMockContext();
    ctx.req.headers.origin = "https://anything.example";
    await cors(config({ allowedOrigins: "*" }))(ctx, vi.fn(async () => {}));

    expect(ctx.res.getHeader("Access-Control-Allow-Origin")).toBe("*");
    expect(ctx.res.getHeader("Access-Control-Allow-Credentials")).toBeUndefined();
  });

  it("rejects disallowed origins on ordinary requests and preflights", async () => {
    const ordinary = createMockContext();
    ordinary.req.headers.origin = "https://evil.example";
    await expect(cors(config())(ordinary, vi.fn())).rejects.toMatchObject({ status: 403 });

    const preflight = createMockContext();
    preflight.req.method = "OPTIONS";
    preflight.req.headers["access-control-request-method"] = "POST";
    await expect(cors(config())(preflight, vi.fn())).rejects.toMatchObject({ status: 403 });
  });

  it("rejects preflight headers not present in the allowlist", async () => {
    const ctx = createMockContext();
    ctx.req.method = "OPTIONS";
    ctx.req.headers.origin = "http://localhost:5173";
    ctx.req.headers["access-control-request-method"] = "POST";
    ctx.req.headers["access-control-request-headers"] = "content-type, x-secret";

    await expect(cors(config())(ctx, vi.fn())).rejects.toMatchObject({
      status: 403,
      message: "Headers not allowed",
    });
  });

  it("answers valid preflights with the configured methods and headers", async () => {
    const ctx = createMockContext();
    ctx.req.method = "OPTIONS";
    ctx.req.headers.origin = "http://localhost:5173";
    ctx.req.headers["access-control-request-method"] = "POST";
    ctx.req.headers["access-control-request-headers"] = "content-type, accept";
    const next = vi.fn();

    await cors(config({ allowCredentials: true }))(ctx, next);

    expect(ctx.res.statusCode).toBe(204);
    expect(ctx.res.getHeader("Access-Control-Allow-Origin")).toBe("http://localhost:5173");
    expect(ctx.res.getHeader("Access-Control-Allow-Methods")).toBe(
      DEFAULT_CONFIG.cors.allowedMethods.join(", "),
    );
    expect(ctx.res.getHeader("Access-Control-Allow-Headers")).toBe(
      DEFAULT_CONFIG.cors.allowedHeaders.join(", "),
    );
    expect(ctx.res.getHeader("Access-Control-Max-Age")).toBe("86400");
    expect(ctx.res.getHeader("Vary")).toBe("Origin");
    expect(next).not.toHaveBeenCalled();
  });

  it("allows preflight requests with no requested headers and no credentials", async () => {
    const ctx = createMockContext();
    ctx.req.method = "OPTIONS";
    ctx.req.headers.origin = "http://localhost:5173";
    ctx.req.headers["access-control-request-method"] = "GET";

    await cors(config())(ctx, vi.fn());

    expect(ctx.res.statusCode).toBe(204);
    expect(ctx.res.getHeader("Access-Control-Allow-Origin")).toBe("*");
    expect(ctx.res.getHeader("Access-Control-Allow-Credentials")).toBeUndefined();
  });
});
