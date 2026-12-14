import type { Middleware, AuthContext } from "../http/context.ts";
import { unauthorized } from "../http/errors.ts";
import { verifyJwt } from "./jwt.ts";

export interface TokenAuthOptions {
  secret: string;
  findUserById?: (id: string) => Promise<AuthContext | null>;
}

export function createTokenAuth(options: TokenAuthOptions): Middleware {
    return async (ctx, next) => {
        const header = ctx.req.headers.authorization;
        if (typeof header !== "string" || !header.startsWith("Bearer ")) {
            return next();
        }
        const result = verifyJwt(header.slice("Bearer ".length).trim(), options.secret);
        if (!result.ok) {
            throw unauthorized(result.reason === "expired" ? "Expired token" : "Invalid token");
        }

        const { findUserById } = options;
        let auth: AuthContext = { userId: result.claims.sub, role: result.claims.role };
        if (findUserById !== undefined) {
            const user = await findUserById(result.claims.sub);
            if (user === null) throw unauthorized("Invalid token");
            auth = user;
        }

        ctx.auth = auth;
        ctx.req.auth = auth;
        await next();
    };
}

export function requireAuth(): Middleware {
  return async (ctx) => {
    if (!ctx.auth) throw unauthorized();
  };
}
