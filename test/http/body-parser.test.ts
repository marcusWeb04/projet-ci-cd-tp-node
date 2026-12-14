import type { IncomingMessage } from "node:http";
import { describe, expect, it, vi } from "vitest";
import type { Context } from "../../packages/framework/src/http/context.ts";
import { jsonBody } from "../../packages/framework/src/http/body-parser.ts";
import { createMockContext } from "../middleware/helpers.ts";

function bodyContext(contentLength?: string) {
  const listeners = new Map<string, (value?: unknown) => void>();
  const headers: Record<string, string> = {};
  if (contentLength !== undefined) headers["content-length"] = contentLength;
  const req = {
    headers,
    on: vi.fn((event: string, listener: (value?: unknown) => void) => {
      listeners.set(event, listener);
      return req;
    }),
    destroy: vi.fn(),
  };
  const ctx = createMockContext({ req: req as unknown as IncomingMessage });
  return {
    ctx,
    req,
    emit: (event: string, value?: unknown) => listeners.get(event)?.(value),
  };
}

describe("jsonBody", () => {
  it("parses a JSON request body", async () => {
    const { ctx, emit } = bodyContext();
    const pending = jsonBody()(ctx, vi.fn());
    emit("data", Buffer.from('{"name":"Ada"}'));
    emit("end");

    await expect(pending).resolves.toBeUndefined();
    expect(ctx.body).toEqual({ name: "Ada" });
  });

  it("resolves without a body when the stream is empty", async () => {
    const { ctx, emit } = bodyContext("0");
    const pending = jsonBody()(ctx, vi.fn());
    emit("end");

    await expect(pending).resolves.toBeUndefined();
    expect(ctx.body).toBeUndefined();
  });

  it("rejects a declared body that exceeds the limit before subscribing", async () => {
    const { ctx, req } = bodyContext("6");

    await expect(jsonBody(5)(ctx, vi.fn())).rejects.toMatchObject({
      status: 413,
      message: "Request body too large",
    });
    expect(req.on).not.toHaveBeenCalled();
  });

  it("destroys the request when streamed content exceeds the limit", async () => {
    const { ctx, req, emit } = bodyContext();
    const pending = jsonBody(4)(ctx, vi.fn());
    emit("data", Buffer.from("12345"));

    await expect(pending).rejects.toMatchObject({ status: 413 });
    expect(req.destroy).toHaveBeenCalledOnce();
    emit("end");
    expect(ctx.body).toBeUndefined();
  });

  it("rejects malformed JSON and request stream errors", async () => {
    const malformed = bodyContext();
    const malformedPending = jsonBody()(malformed.ctx, vi.fn());
    malformed.emit("data", Buffer.from("{"));
    malformed.emit("end");
    await expect(malformedPending).rejects.toMatchObject({
      status: 400,
      message: "Malformed JSON body",
    });

    const failed = bodyContext();
    const failedPending = jsonBody()(failed.ctx, vi.fn());
    failed.emit("error", new Error("stream failed"));
    await expect(failedPending).rejects.toMatchObject({
      status: 400,
      message: "Could not read request body",
    });
  });
});
