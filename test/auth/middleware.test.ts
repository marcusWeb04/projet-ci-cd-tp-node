import { describe, expect, it, vi } from "vitest";
import { authenticate, requireAuth, requireRole } from "../../packages/framework/src/auth/middleware.ts";
import { signJwt } from "../../packages/framework/src/auth/jwt.ts";
import { HttpError } from "../../packages/framework/src/http/errors.ts";
import type { Context } from "../../packages/framework/src/http/context.ts";

const SECRET = "s".repeat(64);

function createContext(authorization?: string, auth?: { userId: string; role: string }): Context {
  return {
    req: { headers: authorization === undefined ? {} : { authorization } },
    auth,
  } as unknown as Context;
}

async function middlewareError(run: () => Promise<unknown>): Promise<HttpError> {
  try {
    await run();
  } catch (error) {
    return error as HttpError;
  }
  throw new Error("expected the middleware to throw");
}

describe("authenticate", () => {
  it("passes through and leaves auth empty when no Authorization header is sent", async () => {
    const ctx = createContext();
    const next = vi.fn(async () => {});
    await authenticate(SECRET)(ctx, next);
    expect(next).toHaveBeenCalledTimes(1);
    expect(ctx.auth).toBeUndefined();
  });

  it("ignores non-Bearer authorization schemes", async () => {
    const ctx = createContext("Basic dXNlcjpwYXNz");
    const next = vi.fn(async () => {});
    await authenticate(SECRET)(ctx, next);
    expect(next).toHaveBeenCalledTimes(1);
    expect(ctx.auth).toBeUndefined();
  });

  it("sets ctx.auth from a valid Bearer token before calling next", async () => {
    const token = signJwt({ sub: "user-1", role: "admin" }, SECRET, 60);
    const ctx = createContext(`Bearer ${token}`);
    const authDuringNext: unknown[] = [];
    const next = vi.fn(async () => { authDuringNext.push(ctx.auth); });
    await authenticate(SECRET)(ctx, next);
    expect(next).toHaveBeenCalledTimes(1);
    expect(authDuringNext[0]).toEqual({ userId: "user-1", role: "admin" });
    expect(ctx.auth).toEqual({ userId: "user-1", role: "admin" });
  });

  it("tolerates extra spaces after Bearer", async () => {
    const token = signJwt({ sub: "user-1", role: "admin" }, SECRET, 60);
    const ctx = createContext(`Bearer   ${token}`);
    const next = vi.fn(async () => {});
    await authenticate(SECRET)(ctx, next);
    expect(ctx.auth).toEqual({ userId: "user-1", role: "admin" });
    expect(next).toHaveBeenCalledTimes(1);
  });

  it("rejects an expired token and does not call next", async () => {
    const token = signJwt({ sub: "user-1", role: "admin" }, SECRET, -10);
    const ctx = createContext(`Bearer ${token}`);
    const next = vi.fn(async () => {});
    const error = await middlewareError(() => authenticate(SECRET)(ctx, next));
    expect(error).toBeInstanceOf(HttpError);
    expect(error.message).toBe("Token expired");
    expect(next).not.toHaveBeenCalled();
  });

  it("rejects an invalid signature and does not call next", async () => {
    const token = signJwt({ sub: "user-1", role: "admin" }, SECRET, 60);
    const ctx = createContext(`Bearer ${token}`);
    const next = vi.fn(async () => {});
    const error = await middlewareError(() => authenticate("wrong-secret")(ctx, next));
    expect(error).toBeInstanceOf(HttpError);
    expect(error.message).toBe("Invalid token");
    expect(next).not.toHaveBeenCalled();
  });
});
describe("requireAuth", () => {
  it("resolves when the request has been authenticated", async () => {
    const ctx = createContext(undefined, { userId: "user-1", role: "admin" });
    const next = vi.fn(async () => {});
    // requireAuth ignores next; it's passed only to satisfy the Middleware signature
    await expect(requireAuth()(ctx, next)).resolves.toBeUndefined();
  });

  it("rejects unauthenticated requests", async () => {
    const ctx = createContext();
    const next = vi.fn(async () => {});
    const error = await middlewareError(() => requireAuth()(ctx, next));
    expect(error).toBeInstanceOf(HttpError);
    expect(next).not.toHaveBeenCalled();
  });
});

describe("requireRole", () => {
  it("resolves for an allowed role", async () => {
    const ctx = createContext(undefined, { userId: "user-1", role: "admin" });
    const next = vi.fn(async () => {});
    await expect(requireRole("admin", "moderator")(ctx, next)).resolves.toBeUndefined();
  });

  it("rejects a role outside the allowlist", async () => {
    const ctx = createContext(undefined, { userId: "user-1", role: "guest" });
    const next = vi.fn(async () => {});
    const error = await middlewareError(() => requireRole("admin")(ctx, next));
    expect(error).toBeInstanceOf(HttpError);
    expect(next).not.toHaveBeenCalled();
  });

  it("rejects unauthenticated requests before checking roles", async () => {
    const ctx = createContext();
    const next = vi.fn(async () => {});
    const error = await middlewareError(() => requireRole("admin")(ctx, next));
    expect(error).toBeInstanceOf(HttpError);
    expect(next).not.toHaveBeenCalled();
  });

  it("denies every role when called without arguments", async () => {
    const ctx = createContext(undefined, { userId: "user-1", role: "admin" });
    const next = vi.fn(async () => {});
    const error = await middlewareError(() => requireRole()(ctx, next));
    expect(error).toBeInstanceOf(HttpError);
    expect(next).not.toHaveBeenCalled();
  });
});
