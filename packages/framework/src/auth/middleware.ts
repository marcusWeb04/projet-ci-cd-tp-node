import { Middleware } from "../http/context.ts";
import { forbidden, HttpError, unauthorized } from "../http/errors.ts";
import { verifyJwt } from "./jwt.ts";

export function authenticate(secret: string): Middleware {
  return async (ctx, next) => {
    const header = ctx.req.headers["authorization"];
    if (header?.startsWith("Bearer ")) {
      const result = verifyJwt(header.slice(7).trim(), secret);
      if (!result.ok) {
        throw new HttpError(401, result.reason === "expired" ? "Token expired" : "Invalid token",
          undefined, { "WWW-Authenticate": 'Bearer error="invalid_token"' });
      }
      ctx.auth = { userId: result.claims.sub, role: result.claims.role };
    }
    await next();
  };
}

export function requireAuth(): Middleware {
  return async (ctx) => {
    if (!ctx.auth) throw unauthorized();
  };
}

export function requireRole(...roles: string[]): Middleware {
  return async (ctx) => {
    if (!ctx.auth) throw unauthorized();
    if (!roles.includes(ctx.auth.role)) throw forbidden();
  };
}
