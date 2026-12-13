import { describe, expect, it } from "vitest";
import { defineConfig } from "../../packages/framework/src/config/define.ts";
import { DEFAULT_CONFIG } from "../../packages/framework/src/config/default.ts";
import { ConfigError } from "../../packages/framework/src/config/errors.ts";

const SECRET = "s".repeat(64);

function defineError(overrides?: Parameters<typeof defineConfig>[0]): ConfigError {
  try {
    defineConfig(overrides);
  } catch (error) {
    return error as ConfigError;
  }
  throw new Error("expected defineConfig to throw");
}

describe("defineConfig", () => {
  it("rejects the defaults alone because the JWT secret is mandatory", () => {
    expect(defineError()).toBeInstanceOf(ConfigError);
    expect(defineError().path).toBe("auth.jwt.secret");
  });

  it("rejects an empty override object for the same reason", () => {
    expect(defineError({}).path).toBe("auth.jwt.secret");
  });

  it("merges the user overrides over the defaults", () => {
    const config = defineConfig({
      auth: { jwt: { secret: SECRET, tokenLifetime: 3600 } },
      server: { port: 9000 },
    });
    expect(config.server).toEqual({ host: "0.0.0.0", port: 9000 });
    expect(config.auth.jwt).toEqual({ secret: SECRET, tokenLifetime: 3600 });
    expect(config.auth.password).toEqual({ costFactor: 12 });
    expect(config.database).toEqual(DEFAULT_CONFIG.database);
    expect(config.api).toEqual({ version: "v1", basePath: "/api" });
  });

  it("replaces arrays instead of merging them", () => {
    const config = defineConfig({ auth: { jwt: { secret: SECRET } }, uploads: { allowedMimeTypes: ["application/json"] } });
    expect(config.uploads.allowedMimeTypes).toEqual(["application/json"]);
    expect(config.uploads.allowedMimeTypes).not.toBe(DEFAULT_CONFIG.uploads.allowedMimeTypes);
  });

  it("keeps the default value when the override is undefined", () => {
    const config = defineConfig({ auth: { jwt: { secret: SECRET } }, cors: { enabled: undefined } });
    expect(config.cors.enabled).toBe(true);
  });

  it("returns a deeply frozen configuration", () => {
    const config = defineConfig({ auth: { jwt: { secret: SECRET } } });
    expect(Object.isFrozen(config)).toBe(true);
    expect(Object.isFrozen(config.server)).toBe(true);
    expect(Object.isFrozen(config.auth.jwt)).toBe(true);
    expect(Object.isFrozen(config.cors.allowedMethods)).toBe(true);
    expect(() => { config.server.port = 1234; }).toThrow(TypeError);
  });

  it("validates the merged result and reports the offending path", () => {
    const error = defineError({ auth: { jwt: { secret: SECRET } }, server: { port: 0 } });
    expect(error).toBeInstanceOf(ConfigError);
    expect(error.path).toBe("server.port");
  });

  it("leaves DEFAULT_CONFIG untouched", () => {
    const snapshot = structuredClone(DEFAULT_CONFIG);
    defineConfig({ auth: { jwt: { secret: SECRET } }, server: { port: 9000 } });
    expect(DEFAULT_CONFIG).toStrictEqual(snapshot);
  });
});
