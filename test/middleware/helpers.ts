import { IncomingMessage, ServerResponse } from "node:http";
import { Socket } from "node:net";
import { Readable } from "node:stream";
import { Context } from "../../packages/framework/src/http/context.ts";

interface MockSocket extends Socket {
  remoteAddress: string;
}

export function createMockContext(overrides: Partial<Context> = {}): Context {
  const socket = new Socket() as MockSocket;
  // Override the getter to make it writable
  Object.defineProperty(socket, "remoteAddress", {
    value: undefined,
    writable: true,
    configurable: true,
  });

  const req = new IncomingMessage(socket);
  const res = new ServerResponse(req);

  const ctx: Context = {
    req,
    res,
    params: {},
    query: new URLSearchParams(),
    respond: (status, body, headers) => {
      res.statusCode = status;
      if (headers) {
        Object.entries(headers).forEach(([key, value]) => {
          res.setHeader(key, value);
        });
      }
      if (body !== undefined) {
        res.end(typeof body === "string" ? body : JSON.stringify(body));
      } else {
        res.end();
      }
    },
    ...overrides,
  };

  return ctx;
}

export function createMockReadableStream(content: string): Readable {
  return Readable.from([content]);
}
