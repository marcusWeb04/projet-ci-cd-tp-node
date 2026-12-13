import type http from "node:http";
import type { Router } from "../router/types.ts";

type ControllerAction = (
    req: http.IncomingMessage,
    res: http.ServerResponse,
    params: Record<string, string>,
) => unknown;

type ControllerInstance = Record<string, unknown>;
type ControllerConstructor = new () => ControllerInstance;

export type DispatcherDeps = {
  router: Router;
  loadController: (name: string) => Promise<ControllerConstructor>;
};

export function createDispatcher({ router, loadController }: DispatcherDeps) {
  return async function handle(
      request: http.IncomingMessage,
      response: http.ServerResponse,
  ) {
    let url: URL;
    try {
      url = new URL(request.url ?? "/", `http://${request.headers.host ?? "localhost"}`);
    } catch {
      response.writeHead(400, { "Content-Type": "application/json" });
      return response.end(JSON.stringify({ error: "Requête invalide" }));
    }

    const method = request.method ?? "GET";

    const match = router(url, method);

    if (!match) {
      response.writeHead(404, { "Content-Type": "application/json" });
      return response.end(JSON.stringify({ error: "Route introuvable" }));
    }

    try {
      const ControllerClass = await loadController(match.controller);
      const instance = new ControllerClass();
      const handler = instance[match.action];

      if (typeof handler !== "function") {
        console.error(`Action "${match.action}" introuvable dans ${match.controller}`);
        response.writeHead(500, { "Content-Type": "application/json" });
        return response.end(JSON.stringify({ error: "Erreur serveur" }));
      }

      await (handler as ControllerAction).call(instance, request, response, match.params);
    } catch (error) {
      console.error(error);
      if (response.writableEnded) return;
      if (!response.headersSent) {
        response.writeHead(500, { "Content-Type": "application/json" });
      }
      response.end(JSON.stringify({ error: "Erreur serveur" }));
    }
  };
}