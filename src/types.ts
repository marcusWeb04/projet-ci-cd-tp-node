import type { IncomingMessage, ServerResponse } from "node:http";

export type Params = Record<string, string>;
export type Query = Record<string, string>;

export type Context = {
  request: IncomingMessage;
  response: ServerResponse<IncomingMessage>;
  pathname: string;
  params: Params;
  query: Query;
};

export type Handler = (context: Context) => void | Promise<void>;