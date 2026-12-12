import { CorsConfig } from "../config/types.ts";
import { Middleware } from "./context.ts";
import { HttpError } from "./errors.ts";

const originAllowed = (origin: string, cfg: CorsConfig) =>
  cfg.allowedOrigins === "*" || cfg.allowedOrigins.includes(origin);

export function cors(cfg: CorsConfig): Middleware {
  return async (ctx, next) => {
    if (!cfg.enabled) return next();
    const { req, res } = ctx;
    const origin = req.headers["origin"];
    const isPreflight =
      req.method === "OPTIONS" && req.headers["access-control-request-method"] !== undefined;

    if (isPreflight) {
      if (!origin || !originAllowed(origin, cfg))
        throw new HttpError(403, "Origin not allowed");
      const requested = String(req.headers["access-control-request-headers"] ?? "")
        .split(",").map((h) => h.trim().toLowerCase()).filter(Boolean);
      const allowedLower = cfg.allowedHeaders.map((h) => h.toLowerCase());
      if (requested.some((h) => !allowedLower.includes(h)))
        throw new HttpError(403, "Headers not allowed");
      res.setHeader("Access-Control-Allow-Origin",
        cfg.allowCredentials ? origin : "*");
      if (cfg.allowCredentials) res.setHeader("Access-Control-Allow-Credentials", "true");
      res.setHeader("Access-Control-Allow-Methods", cfg.allowedMethods.join(", "));
      res.setHeader("Access-Control-Allow-Headers", cfg.allowedHeaders.join(", "));
      res.setHeader("Access-Control-Max-Age", "86400");
      res.setHeader("Vary", "Origin");
      ctx.respond(204, undefined);
      return;
    }

    if (origin) {
      if (!originAllowed(origin, cfg)) throw new HttpError(403, "Origin not allowed");
      res.setHeader("Access-Control-Allow-Origin", cfg.allowCredentials ? origin : "*");
      res.setHeader("Vary", "Origin");
      if (cfg.allowCredentials) res.setHeader("Access-Control-Allow-Credentials", "true");
    }
    await next();
  };
}
