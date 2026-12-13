import { Middleware } from "./context.ts";
import { HttpError } from "./errors.ts";

export function jsonBody(limitBytes = 1048576): Middleware {
  return (ctx) => new Promise<void>((resolve, reject) => {
    const { req } = ctx;
    let settled = false;
    const done = (fn: () => void) => { if (!settled) { settled = true; fn(); } };

    const declared = Number(req.headers["content-length"]);
    if (Number.isFinite(declared) && declared > limitBytes)
      return done(() => reject(new HttpError(413, "Request body too large")));

    const chunks: Buffer[] = [];
    let size = 0;
    req.on("data", (c: Buffer) => {
      size += c.length;
      if (size > limitBytes) {
        req.destroy();
        done(() => reject(new HttpError(413, "Request body too large")));
        return;
      }
      chunks.push(c);
    });
    req.on("end", () => done(() => {
      if (size === 0) { resolve(); return; }
      try { ctx.body = JSON.parse(Buffer.concat(chunks).toString("utf8")); resolve(); }
      catch { reject(new HttpError(400, "Malformed JSON body")); }
    }));
    req.on("error", () => done(() => reject(new HttpError(400, "Could not read request body"))));
  });
}
