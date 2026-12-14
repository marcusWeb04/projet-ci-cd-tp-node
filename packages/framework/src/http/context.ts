import { IncomingMessage, ServerResponse } from "node:http";

export interface AuthContext { userId: string; role: string; }

declare module "node:http" {
  interface IncomingMessage {
    auth?: AuthContext;
  }
}

export interface Context {
  req: IncomingMessage;
  res: ServerResponse;
  params: Record<string, string>;
  query: URLSearchParams;
  body?: unknown;
  auth?: AuthContext;
  routeName?: string;
  respond(status: number, body?: unknown, headers?: Record<string, string>): void;
}

export type Middleware = (ctx: Context, next: () => Promise<void>) => Promise<void>;
