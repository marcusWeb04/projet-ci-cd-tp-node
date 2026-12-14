import jwt from "jsonwebtoken";
import type { JwtPayload } from "jsonwebtoken";

const { JsonWebTokenError, TokenExpiredError } = jwt;

export interface TokenClaims { sub: string; role: string; [k: string]: unknown; }
export type VerifyResult =
  | { ok: true; claims: TokenClaims }
  | { ok: false; reason: "malformed" | "bad_signature" | "expired" };

export function signJwt(claims: TokenClaims, secret: string, lifetimeSeconds: number): string {
  return jwt.sign(claims as JwtPayload, secret, {
    algorithm: "HS256",
    expiresIn: lifetimeSeconds
  });
}

export function verifyJwt(token: string, secret: string): VerifyResult {
  try {
    const payload = jwt.verify(token, secret, { algorithms: ["HS256"] }) as JwtPayload;
    const { sub, role } = payload;
    if (typeof sub !== "string" || typeof role !== "string")
      return { ok: false, reason: "malformed" };
    return { ok: true, claims: payload as TokenClaims };
  } catch (err) {
    if (err instanceof TokenExpiredError) return { ok: false, reason: "expired" };
    if (err instanceof JsonWebTokenError) return { ok: false, reason: "bad_signature" };
    throw err;
  }
}
