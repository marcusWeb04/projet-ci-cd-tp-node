import type { ServerResponse } from "node:http";
import type { FrameworkConfig } from "../config/index.js";

export type Responder = (
  res: ServerResponse,
  status: number,
  body?: unknown,
  headers?: Record<string, string>,
) => void;

export function createResponder(config: FrameworkConfig): Responder {
  const securityHeaders: Record<string, string> = config.securityHeaders.enabled
    ? { ...config.securityHeaders.headers }
    : {};

  return (res, status, body, extra = {}) => {
    const headers: Record<string, string> = { ...securityHeaders, ...extra };

    if (body === undefined || body === null || status === 204 || status === 304) {
      res.writeHead(status, headers);
      res.end();
      return;
    }

    const payload = JSON.stringify(body);
    headers["Content-Type"] = "application/json; charset=utf-8";
    headers["Content-Length"] = String(Buffer.byteLength(payload));
    res.writeHead(status, headers);
    res.end(payload);
  };
}
