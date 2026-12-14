import { describe, expect, it, vi } from "vitest";
import type { Responder } from "../../packages/framework/src/server/respond.ts";
import { createMockContext } from "../middleware/helpers.ts";
import { createErrorHandler } from "../../packages/framework/src/http/error-handler.ts";
import { HttpError } from "../../packages/framework/src/http/errors.ts";

describe("createErrorHandler", () => {
  it("destroys a response whose headers have already been sent", () => {
    const respond = vi.fn<Responder>();
    const log = vi.fn();
    const res = createMockContext().res;
    Object.defineProperty(res, "headersSent", { value: true });
    const destroy = vi.spyOn(res, "destroy");

    createErrorHandler(respond, { production: false, log })(new Error("late"), res);

    expect(destroy).toHaveBeenCalledOnce();
    expect(respond).not.toHaveBeenCalled();
    expect(log).not.toHaveBeenCalled();
  });

  it("exposes client errors and logs server errors with the request path", () => {
    const respond = vi.fn<Responder>();
    const log = vi.fn();
    const res = createMockContext().res;
    const handle = createErrorHandler(respond, { production: false, log });

    handle(new HttpError(400, "Bad input"), res, "/users");
    expect(respond).toHaveBeenLastCalledWith(res, 400, { error: "Bad input" }, undefined);

    const serverError = new HttpError(500, "Internal detail");
    handle(serverError, res, "/users");
    expect(log).toHaveBeenCalledWith(expect.stringContaining("HttpError 500 /users:"));
    expect(respond).toHaveBeenLastCalledWith(res, 500, { error: "Internal detail" }, undefined);
  });

  it("hides non-exposed errors in production but respects exposed errors", () => {
    const respond = vi.fn<Responder>();
    const log = vi.fn();
    const res = createMockContext().res;
    const handle = createErrorHandler(respond, { production: true, log });

    handle(new HttpError(500, "secret", undefined, { "Retry-After": "3" }, false), res);
    expect(respond).toHaveBeenCalledWith(
      res,
      500,
      { error: "Internal Server Error" },
      { "Retry-After": "3" },
    );
    handle(new HttpError(404, "Not found"), res);
    expect(respond).toHaveBeenLastCalledWith(res, 404, { error: "Not found" }, undefined);
  });

  it("logs unknown errors and returns environment-specific details", () => {
    const respond = vi.fn<Responder>();
    const log = vi.fn();
    const res = createMockContext().res;

    createErrorHandler(respond, { production: true, log })(new Error("database down"), res, "/items");
    expect(log).toHaveBeenCalledWith(expect.stringContaining("Unhandled error /items: Error: database down"));
    expect(respond).toHaveBeenLastCalledWith(res, 500, { error: "Internal Server Error" });

    createErrorHandler(respond, { production: false, log })("unexpected", res);
    expect(log).toHaveBeenLastCalledWith("Unhandled error: unexpected");
    expect(respond).toHaveBeenLastCalledWith(res, 500, {
      error: "Internal Server Error",
      debug: "unexpected",
    });

    createErrorHandler(respond, { production: false, log })(new Error("failed"), res);
    expect(respond).toHaveBeenLastCalledWith(res, 500, {
      error: "Internal Server Error",
      debug: "failed",
    });
  });

  it("includes structured details for exposed HTTP errors", () => {
    const respond = vi.fn<Responder>();
    const res = createMockContext().res;

    createErrorHandler(respond, { production: false, log: vi.fn() })(
      new HttpError(422, "Invalid", { email: ["invalid"] }),
      res,
    );
    expect(respond).toHaveBeenCalledWith(res, 422, {
      error: "Invalid",
      details: { email: ["invalid"] },
    }, undefined);
  });
});
