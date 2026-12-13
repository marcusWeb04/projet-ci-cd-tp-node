import { Context, Middleware } from "../http/context.ts";

export interface RunMiddlewaresOptions {
  onError: (err: unknown, ctx: Context) => void | Promise<void>;
}

export function createMiddlewareRunner(opts: RunMiddlewaresOptions) {
  return async function runMiddlewares(middlewares: Middleware[], ctx: Context) {
    let index = -1;
    let responseSent = false;

    const originalRespond = ctx.respond;
    ctx.respond = (status, body, headers) => {
      if (responseSent) {
        return;
      }
      responseSent = true;
      originalRespond(status, body, headers);
    };

    const dispatch = async (i: number): Promise<void> => {
      if (i <= index) {
        throw new Error("next() called multiple times");
      }
      index = i;

      const fn = middlewares[i];
      if (!fn) return;

      try {
        await fn(ctx, () => dispatch(i + 1));
      } catch (err) {
        await opts.onError(err, ctx);
      }
    };

    try {
      await dispatch(0);
    } catch (err) {
      await opts.onError(err, ctx);
    }
  };
}
