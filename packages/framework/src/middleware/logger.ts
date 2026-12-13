import { Middleware } from "../http/context.ts";

export interface LoggerConfig {
  enabled: boolean;
  log: (message: string) => void;
}

export function logger(config: LoggerConfig): Middleware {
  return async (ctx, next) => {
    if (!config.enabled) return next();

    const start = Date.now();
    const { req, res } = ctx;

    const method = req.method;
    const url = req.url;
    const ip = req.headers["x-forwarded-for"]?.toString().split(",")[0].trim()
      || req.socket.remoteAddress
      || "unknown";
    const userAgent = req.headers["user-agent"] || "-";

    try {
      await next();
    } finally {
      const duration = Date.now() - start;
      const status = res.statusCode;

      const routeName = ctx.routeName || "unmatched";

      const timestamp = new Date().toISOString();
      const logMessage =
        `[${timestamp}] ${method} ${url} ${status} ${duration}ms ` +
        `- Route: ${routeName} - IP: ${ip} - UA: ${userAgent}`;

      config.log(logMessage);
    }
  };
}
