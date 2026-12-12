import { describe, expect, it } from "vitest";
import { ConfigError } from "../../packages/framework/src/config/errors.ts";

describe("ConfigError", () => {
  it("formats the message with the config path", () => {
    expect(new ConfigError("server.port", "boom").message).toBe("[config] server.port: boom");
  });

  it("exposes its name and the config path", () => {
    const error = new ConfigError("auth.jwt.secret", "missing");
    expect(error.name).toBe("ConfigError");
    expect(error.path).toBe("auth.jwt.secret");
  });

  it("is an Error", () => {
    expect(new ConfigError("a", "b")).toBeInstanceOf(Error);
    expect(new ConfigError("a", "b")).toBeInstanceOf(ConfigError);
  });
});
