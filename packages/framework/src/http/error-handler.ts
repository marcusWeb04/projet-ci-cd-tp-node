import type { ServerResponse } from "node:http";
import { HttpError } from "./errors.js";
import type { Responder } from "../server/respond.js";

export interface ErrorHandlerOptions {
  production: boolean;
  log: (message: string) => void;
}

export function createErrorHandler(respond: Responder, opts: ErrorHandlerOptions) {
  return function handleError(err: unknown, res: ServerResponse, path = ""): void {
    if (res.headersSent) {
      res.destroy();
      return;
    }

    if (err instanceof HttpError) {
      if (err.status >= 500) {
        opts.log(`${err.name} ${err.status}${path ? ` ${path}` : ""}: ${err.stack}`);
      }
      const expose = opts.production ? err.expose : true;
      respond(
        res,
        err.status,
        expose
          ? { error: err.message, ...(err.details ? { details: err.details } : {}) }
          : { error: "Internal Server Error" },
        err.headers,
      );
      return;
    }

    opts.log(`Unhandled error${path ? ` ${path}` : ""}: ${err instanceof Error ? err.stack : String(err)}`);
    if (opts.production) {
      respond(res, 500, { error: "Internal Server Error" });
    } else {
      respond(res, 500, { error: "Internal Server Error", debug: err instanceof Error ? err.message : String(err) });
    }
  };
}
