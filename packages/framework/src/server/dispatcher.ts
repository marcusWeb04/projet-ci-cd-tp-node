import type http from "node:http";
import { Context, type Middleware } from "../http/context.ts";
import { HttpError } from "../http/errors.ts";
import { createMiddlewareRunner } from "../middleware/middleware-runner.ts";
import { logger } from "../middleware/logger.ts";
import { compression } from "../middleware/compression.ts";
import { rateLimiter } from "../middleware/rate-limiter.ts";
import { createTokenAuth } from "../auth/token-auth.ts";
import type { ControllerLoader } from "../controllers/loader.ts";
import type { Router } from "../router/types.ts";
import type { FrameworkConfig } from "../config/index.ts";

type ControllerAction = (
    req: http.IncomingMessage,
    res: http.ServerResponse,
    params: Record<string, string>,
) => unknown;

type ControllerInstance = Record<string, unknown>;

export type DispatcherDeps = {
    router: Router;
    loadController: ControllerLoader;
    config: FrameworkConfig; // ← nouveau
};

export function createDispatcher({ router, loadController, config }: DispatcherDeps) {
  const jwtSecret = config.auth.jwt.secret;
  if (typeof jwtSecret !== "string" || jwtSecret.length < 32) {
      throw new Error("auth.jwt.secret manquant ou trop court (32 caractères minimum)");
  }

  return async function handle(
      request: http.IncomingMessage,
      response: http.ServerResponse,
  ): Promise<void> {
    let url: URL;
    try {
      url = new URL(request.url ?? "/", `http://${request.headers.host ?? "localhost"}`);
    } catch {
      response.writeHead(400, { "Content-Type": "application/json" });
      response.end(JSON.stringify({ error: "Requête invalide" }));
      return;
    }

    const ctx: Context = {
      req: request,
      res: response,
      params: {},
      query: url.searchParams,
      respond: (status, body, headers) => {
        response.writeHead(status, headers);
        if (body === undefined) { response.end(); return; }
        response.end(
            typeof body === "string" || Buffer.isBuffer(body) ? body : JSON.stringify(body),
        );
      },
    };

    // Le dispatch des routes = DERNIER maillon : ton ancien code, déplacé tel quel.
    const routeDispatch: Middleware = async (ctx) => {
      const method = ctx.req.method ?? "GET";
      const match = router(url, method);
      if (!match) {
        return ctx.respond(404, { error: "Route introuvable" });
      }
      ctx.params = match.params;
      ctx.routeName = `${match.controller}.${match.action}`;

      const ControllerClass = await loadController(match.controller);
      const instance = new ControllerClass();
      const handler = (instance as Record<string, unknown>)[match.action];
      if (typeof handler !== "function") {
        throw new HttpError(500, `Action "${match.action}" introuvable`);
      }
      await (handler as ControllerAction).call(instance, ctx.req, ctx.res, ctx.params);
    };

    const middlewares: Middleware[] = [
      logger({ enabled: true, log: (message) => console.log(message) }),
      compression({ enabled: true, threshold: 1024 }),
      rateLimiter(config.rateLimit),
      createTokenAuth({ secret: jwtSecret }),
      routeDispatch,
    ];

    const run = createMiddlewareRunner({
      onError: (err, ctx) => {
        const res = ctx.res;
        if (res.writableEnded) return;

        if (err instanceof HttpError) {
          if (res.headersSent) { res.end(); return; }
          ctx.respond(err.status, { error: err.message, details: err.details }, err.headers);
          return;
        }
        if ((err as { code?: string }).code === "23505") {
          if (res.headersSent) { res.end(); return; }
          ctx.respond(409, { error: "conflit" });
          return;
        }
        console.error(err);
        if (res.headersSent) { res.end(); return; }
        ctx.respond(500, { error: "Erreur serveur" });
      },
    });

    await run(middlewares, ctx);
  };
}
