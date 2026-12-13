import { Readable } from "node:stream";
import {
  createGzip,
  createBrotliCompress,
  createDeflate,
  gzipSync,
  brotliCompressSync,
  deflateSync,
  constants
} from "node:zlib";
import { Middleware } from "../http/context.ts";

interface CompressionConfig {
  enabled: boolean;
  threshold: number;
}

export function compression(config: CompressionConfig): Middleware {
  return async (ctx, next) => {
    if (!config.enabled) return next();

    const accept = String(ctx.req.headers["accept-encoding"] || "");

    let algorithm: "br" | "gzip" | "deflate" | null = null;
    if (accept.includes("br")) algorithm = "br";
    else if (accept.includes("gzip")) algorithm = "gzip";
    else if (accept.includes("deflate")) algorithm = "deflate";

    const existingVary = ctx.res.getHeader("Vary");
    if (existingVary) {
      if (!String(existingVary).toLowerCase().includes("accept-encoding")) {
        ctx.res.setHeader("Vary", `${existingVary}, Accept-Encoding`);
      }
    } else {
      ctx.res.setHeader("Vary", "Accept-Encoding");
    }

    if (!algorithm) {
      return next();
    }

    const originalRespond = ctx.respond;

    ctx.respond = (status, body, headers) => {
      const finalHeaders = { ...(headers || {}) };

      delete finalHeaders["Content-Length"];
      delete finalHeaders["content-length"];

      let finalBody = body;

      if (body instanceof Readable) {
        let compressStream;
        if (algorithm === "br") compressStream = createBrotliCompress();
        else if (algorithm === "gzip") compressStream = createGzip();
        else compressStream = createDeflate();

        finalBody = body.pipe(compressStream);
        finalHeaders["Content-Encoding"] = algorithm;
      }
      else if (typeof body === "string" || Buffer.isBuffer(body)) {
        const buf = typeof body === "string" ? Buffer.from(body) : body;

        if (buf.length >= config.threshold) {
          let compressed: Buffer;
          if (algorithm === "br") {
            compressed = brotliCompressSync(buf, {
              params: { [constants.BROTLI_PARAM_QUALITY]: 4 }
            });
          } else if (algorithm === "gzip") {
            compressed = gzipSync(buf);
          } else {
            compressed = deflateSync(buf);
          }
          finalBody = compressed;
          finalHeaders["Content-Encoding"] = algorithm;
        }
      }

      originalRespond(status, finalBody, finalHeaders);
    };

    await next();
  };
}
