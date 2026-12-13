import { afterEach, describe, expect, it, vi } from "vitest";
import jwt from "jsonwebtoken";
import { signJwt, verifyJwt, type TokenClaims } from "../../packages/framework/src/auth/jwt.ts";

const SECRET = "s".repeat(64);
const CLAIMS: TokenClaims = { sub: "user-1", role: "admin" };

describe("signJwt", () => {
  it("signs an HS256 token carrying the claims and an expiry", () => {
    const token = signJwt(CLAIMS, SECRET, 60);
    const decoded = jwt.decode(token, { complete: true });
    expect(decoded).not.toBeNull();
    expect(decoded?.header.alg).toBe("HS256");
    expect(decoded?.payload.sub).toBe("user-1");
    expect(decoded?.payload.role).toBe("admin");
    expect(typeof decoded?.payload.exp).toBe("number");
    expect(decoded?.payload.exp).toBeGreaterThan(Math.floor(Date.now() / 1000));
  });
});

describe("verifyJwt", () => {
  it("accepts a freshly signed token and returns its claims", () => {
    const token = signJwt({ sub: "user-1", role: "admin", extra: "kept" }, SECRET, 60);
    expect(verifyJwt(token, SECRET)).toEqual({
      ok: true,
      claims: expect.objectContaining({ sub: "user-1", role: "admin", extra: "kept" }),
    });
  });

  it("rejects a token signed with a different secret", () => {
    const token = signJwt(CLAIMS, SECRET, 60);
    expect(verifyJwt(token, "other-secret")).toEqual({ ok: false, reason: "bad_signature" });
  });

  it("rejects a malformed token string", () => {
    expect(verifyJwt("not-a-jwt", SECRET)).toEqual({ ok: false, reason: "bad_signature" });
  });

  it("rejects tokens signed with an unexpected algorithm", () => {
    const token = jwt.sign({ ...CLAIMS }, SECRET, { algorithm: "HS512" });
    expect(verifyJwt(token, SECRET)).toEqual({ ok: false, reason: "bad_signature" });
  });

  it("reports expired tokens", () => {
    const token = signJwt(CLAIMS, SECRET, -10);
    expect(verifyJwt(token, SECRET)).toEqual({ ok: false, reason: "expired" });
  });

  it("reports not-yet-valid tokens as bad signature", () => {
    const token = jwt.sign({ ...CLAIMS }, SECRET, { algorithm: "HS256", notBefore: "1h" });
    expect(verifyJwt(token, SECRET)).toEqual({ ok: false, reason: "bad_signature" });
  });

  it("rejects claims without a sub", () => {
    const token = signJwt({ role: "admin" } as unknown as TokenClaims, SECRET, 60);
    expect(verifyJwt(token, SECRET)).toEqual({ ok: false, reason: "malformed" });
  });

  it("rejects claims without a role", () => {
    const token = signJwt({ sub: "user-1" } as unknown as TokenClaims, SECRET, 60);
    expect(verifyJwt(token, SECRET)).toEqual({ ok: false, reason: "malformed" });
  });

  it("rejects claims with a non-string sub", () => {
    const token = signJwt({ sub: 42, role: "admin" } as unknown as TokenClaims, SECRET, 60);
    expect(verifyJwt(token, SECRET)).toEqual({ ok: false, reason: "malformed" });
  });

  it("rethrows errors it does not recognize", () => {
    const boom = new Error("boom");
    const spy = vi.spyOn(jwt, "verify").mockImplementation(() => {
      throw boom;
    });
    try {
      expect(() => verifyJwt("a.b.c", SECRET)).toThrow("boom");
    } finally {
      spy.mockRestore();
    }
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });
});
