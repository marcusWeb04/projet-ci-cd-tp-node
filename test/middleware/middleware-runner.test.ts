import { describe, it, expect, vi } from "vitest";
import { createMiddlewareRunner } from "../../packages/framework/src/middleware/middleware-runner.ts";
import { createMockContext } from "./helpers.ts";
import { Middleware } from "../../packages/framework/src/http/context.ts"

describe("Middleware Runner", () => {
  it("executes middlewares in order (onion model)", async () => {
    const order: string[] = [];
    const middlewares: Middleware[] = [
      async (ctx, next) => {
        order.push("1-before");
        await next();
        order.push("1-after");
      },
      async (ctx, next) => {
        order.push("2-before");
        await next();
        order.push("2-after");
      },
      async (ctx, next) => {
        order.push("3-before");
        await next();
        order.push("3-after");
      },
    ];

    const runner = createMiddlewareRunner({ onError: vi.fn() });
    const ctx = createMockContext();

    await runner(middlewares, ctx);

    expect(order).toEqual([
      "1-before",
      "2-before",
      "3-before",
      "3-after",
      "2-after",
      "1-after",
    ]);
  });

  it("catches errors thrown after next()", async () => {
    const onError = vi.fn();
    const middlewares: Middleware[] = [
      async (ctx, next) => {
        await next();
        throw new Error("Error after next");
      },
    ];

    const runner = createMiddlewareRunner({ onError });
    const ctx = createMockContext();

    await runner(middlewares, ctx);

    expect(onError).toHaveBeenCalledWith(expect.any(Error), ctx);
  });

  it("catches errors thrown before next()", async () => {
    const onError = vi.fn();
    const middlewares = [
      async () => {
        throw new Error("Error before next");
      },
    ];

    const runner = createMiddlewareRunner({ onError });
    const ctx = createMockContext();

    await runner(middlewares, ctx);

    expect(onError).toHaveBeenCalledWith(expect.any(Error), ctx);
  });

  it("forwards errors thrown by the error handler to the outer handler", async () => {
    const handlerError = new Error("error handler failed");
    const onError = vi.fn().mockImplementationOnce(() => {
      throw handlerError;
    });
    const runner = createMiddlewareRunner({
      onError,
    });
    const ctx = createMockContext();
    const middlewareError = new Error("middleware failed");

    await runner([
      async () => {
        throw middlewareError;
      },
    ], ctx);

    expect(onError).toHaveBeenNthCalledWith(1, middlewareError, ctx);
    expect(onError).toHaveBeenNthCalledWith(2, handlerError, ctx);
  });

  it("ensures single response", async () => {
     const respondSpy = vi.fn();
     const middlewares: Middleware[] = [
       async (ctx, next) => {
         ctx.respond(200, { first: true });
         await next();
         ctx.respond(200, { second: true });
       },
       async (ctx) => {
         ctx.respond(200, { third: true });
       },
     ];

     const runner = createMiddlewareRunner({ onError: vi.fn() });
     const ctx = createMockContext({ respond: respondSpy });

     await runner(middlewares, ctx);

     expect(respondSpy).toHaveBeenCalledTimes(1);
     expect(respondSpy).toHaveBeenCalledWith(200, { first: true }, undefined);
   });

  it("throws error when next() is called multiple times", async () => {
    const onError = vi.fn();
    const middlewares: Middleware[] = [
      async (ctx, next) => {
        await next();
        await next();
      },
    ];

    const runner = createMiddlewareRunner({ onError });
    const ctx = createMockContext();

    await runner(middlewares, ctx);

    expect(onError).toHaveBeenCalledWith(
      expect.objectContaining({ message: "next() called multiple times" }),
      ctx
    );
  });

  it("handles empty middleware array", async () => {
    const runner = createMiddlewareRunner({ onError: vi.fn() });
    const ctx = createMockContext();

    await runner([], ctx);
  });

  it("handles async errors", async () => {
    const onError = vi.fn();
    const middlewares = [
      async () => {
        await new Promise((_, reject) => setTimeout(() => reject(new Error("Async error")), 10));
      },
    ];

    const runner = createMiddlewareRunner({ onError });
    const ctx = createMockContext();

    await runner(middlewares, ctx);

    expect(onError).toHaveBeenCalledWith(expect.any(Error), ctx);
  });
});
