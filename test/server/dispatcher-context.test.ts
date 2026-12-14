import type http from "node:http";
import { describe, expect, it, vi } from "vitest";
import { DEFAULT_CONFIG } from "../../packages/framework/src/config/default.ts";
import type { FrameworkConfig } from "../../packages/framework/src/config/types.ts";
import type { Context } from "../../packages/framework/src/http/context.ts";
import { createDispatcher } from "../../packages/framework/src/server/dispatcher.ts";
import type { Router } from "../../packages/framework/src/router/types.ts";

const state = vi.hoisted(() => ({ context: undefined as unknown }));

vi.mock("../../packages/framework/src/middleware/middleware-runner.ts", () => ({
  createMiddlewareRunner: () => async (_middlewares: unknown[], ctx: unknown) => {
    state.context = ctx;
  },
}));

const config: FrameworkConfig = {
  ...DEFAULT_CONFIG,
  auth: {
    ...DEFAULT_CONFIG.auth,
    jwt: { ...DEFAULT_CONFIG.auth.jwt, secret: "sssszzzz11112222----sssszzzz11112222----" },
  },
};

describe("dispatcher context response", () => {
  it("ends empty responses and preserves string and buffer bodies", async () => {
    const request = {
      url: "/",
      method: "GET",
      headers: { host: "localhost" },
    } as unknown as http.IncomingMessage;
    const response = {
      writeHead: vi.fn(),
      end: vi.fn(),
    } as unknown as http.ServerResponse;
    const handle = createDispatcher({
      router: vi.fn(() => null) as unknown as Router,
      loadController: vi.fn(),
      config,
    });

    await handle(request, response);
    const ctx = state.context as Context;
    const buffer = Buffer.from("binary");
    ctx.respond(204);
    ctx.respond(200, "plain text");
    ctx.respond(200, buffer);

    expect(response.writeHead).toHaveBeenNthCalledWith(1, 204, undefined);
    expect(response.writeHead).toHaveBeenNthCalledWith(2, 200, undefined);
    expect(response.writeHead).toHaveBeenNthCalledWith(3, 200, undefined);
    expect(response.end).toHaveBeenNthCalledWith(1);
    expect(response.end).toHaveBeenNthCalledWith(2, "plain text");
    expect(response.end).toHaveBeenNthCalledWith(3, buffer);
  });
});
