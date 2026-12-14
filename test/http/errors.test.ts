import { describe, expect, it } from "vitest";
import {
  HttpError,
  ValidationError,
  forbidden,
  notFound,
  unauthorized,
  type FieldError,
} from "../../packages/framework/src/http/errors.ts";

describe("HttpError", () => {
  it("carries status, message, details and headers", () => {
    const error = new HttpError(418, "short and stout", { cup: ["empty"] }, { "X-Tea": "oolong" });
    expect(error.status).toBe(418);
    expect(error.message).toBe("short and stout");
    expect(error.details).toEqual({ cup: ["empty"] });
    expect(error.headers).toEqual({ "X-Tea": "oolong" });
    expect(error.name).toBe("HttpError");
    expect(error).toBeInstanceOf(Error);
  });

  it("defaults details and headers to undefined and expose to true", () => {
    const error = new HttpError(500, "boom");
    expect(error.details).toBeUndefined();
    expect(error.headers).toBeUndefined();
    expect(error.expose).toBe(true);
  });

  it("honours an explicit expose flag", () => {
    expect(new HttpError(500, "boom", undefined, undefined, false).expose).toBe(false);
  });
});

describe("ValidationError", () => {
  const errors: FieldError[] = [
    { field: "email", message: "is invalid" },
    { field: "password", message: "is too short" },
  ];

  it("maps field errors into details keyed by field", () => {
    const error = new ValidationError(errors);
    expect(error.status).toBe(422);
    expect(error.message).toBe("Validation failed");
    expect(error.details).toEqual({ email: ["is invalid"], password: ["is too short"] });
    expect(error.name).toBe("ValidationError");
    expect(error).toBeInstanceOf(HttpError);
  });

  it("produces empty details when there are no errors", () => {
    expect(new ValidationError([]).details).toEqual({});
  });
});

describe("unauthorized", () => {
  it("defaults to a 401 with a Bearer WWW-Authenticate header", () => {
    const error = unauthorized();
    expect(error.status).toBe(401);
    expect(error.message).toBe("Authentication required");
    expect(error.headers).toEqual({ "WWW-Authenticate": "Bearer" });
  });

  it("accepts a custom message and headers", () => {
    const error = unauthorized("Token expired", { "WWW-Authenticate": 'Bearer error="expired"' });
    expect(error.message).toBe("Token expired");
    expect(error.headers).toEqual({ "WWW-Authenticate": 'Bearer error="expired"' });
  });
});

describe("forbidden", () => {
  it("defaults to a 403 with the default message", () => {
    const error = forbidden();
    expect(error.status).toBe(403);
    expect(error.message).toBe("Insufficient permissions");
  });

  it("accepts a custom message", () => {
    expect(forbidden("admin only").message).toBe("admin only");
  });
});

describe("notFound", () => {
  it("defaults to a 404 with the default message", () => {
    const error = notFound();
    expect(error.status).toBe(404);
    expect(error.message).toBe("Not Found");
  });

  it("accepts a custom message", () => {
    expect(notFound("No such user").message).toBe("No such user");
  });
});
