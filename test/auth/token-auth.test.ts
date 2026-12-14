import { describe, expect, it, vi } from "vitest";
import { signJwt } from "../../packages/framework/src/auth/jwt.ts";
import { createTokenAuth, requireAuth } from "../../packages/framework/src/auth/token-auth.ts";
import { HttpError } from "../../packages/framework/src/http/errors.ts";
import { createMockContext } from "../middleware/helpers.ts";

const SECRET = "t".repeat(64);

function bearer(token: string) {
  const ctx = createMockContext();
  ctx.req.headers.authorization = `Bearer ${token}`;
  return ctx;
}

describe("createTokenAuth", () => {
  it("passes requests without a Bearer token through unchanged", async () => {
    const ctx = createMockContext();
    const next = vi.fn(async () => {});

    await createTokenAuth({ secret: SECRET })(ctx, next);
    ctx.req.headers.authorization = "Basic abc";
    await createTokenAuth({ secret: SECRET })(ctx, next);

    expect(next).toHaveBeenCalledTimes(2);
    expect(ctx.auth).toBeUndefined();
  });

  it("rejects malformed and invalid-signature tokens", async () => {
    await expect(
      createTokenAuth({ secret: SECRET })(bearer("not-a-token"), vi.fn()),
    ).rejects.toMatchObject({ status: 401, message: "Invalid token" });

    const token = signJwt({ sub: "user-1", role: "user" }, SECRET, 60);
    await expect(
      createTokenAuth({ secret: "wrong-secret" })(bearer(token), vi.fn()),
    ).rejects.toBeInstanceOf(HttpError);
  });

  it("sets claims on the context and request before calling next", async () => {
    const ctx = bearer(signJwt({ sub: "user-1", role: "admin" }, SECRET, 60));
    const next = vi.fn(async () => {});

    await createTokenAuth({ secret: SECRET })(ctx, next);

    expect(ctx.auth).toEqual({ userId: "user-1", role: "admin" });
    expect(ctx.req.auth).toEqual(ctx.auth);
    expect(next).toHaveBeenCalledOnce();
  });

  it("uses a looked-up user or rejects when the user no longer exists", async () => {
    const token = signJwt({ sub: "user-2", role: "user" }, SECRET, 60);
    const ctx = bearer(token);
    const lookup = vi.fn(async () => ({ userId: "user-2", role: "moderator" }));

    await createTokenAuth({ secret: SECRET, findUserById: lookup })(ctx, vi.fn());
    expect(lookup).toHaveBeenCalledWith("user-2");
    expect(ctx.auth).toEqual({ userId: "user-2", role: "moderator" });

    const missingUser = bearer(token);
    await expect(
      createTokenAuth({ secret: SECRET, findUserById: vi.fn(async () => null) })(
        missingUser,
        vi.fn(),
      ),
    ).rejects.toMatchObject({ status: 401, message: "Invalid token" });
  });

  it("distinguishes expired from invalid tokens", async () => {
    const expiredToken = signJwt({ sub: "user-1", role: "user" }, SECRET, -1);
    await expect(
      createTokenAuth({ secret: SECRET })(bearer(expiredToken), vi.fn()),
    ).rejects.toMatchObject({ status: 401, message: "Expired token" });

  });
});

describe("requireAuth", () => {
  it("allows authenticated requests and rejects unauthenticated ones", async () => {
    const authenticated = createMockContext({ auth: { userId: "user-1", role: "admin" } });
    await expect(requireAuth()(authenticated, vi.fn())).resolves.toBeUndefined();
    await expect(requireAuth()(createMockContext(), vi.fn())).rejects.toMatchObject({
      status: 401,
      message: "Authentication required",
    });
  });
});
