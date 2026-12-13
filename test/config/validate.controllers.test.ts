import { describe, expect, it } from "vitest";
import { DEFAULT_CONFIG } from "../../packages/framework/src/config/default.ts";
import { validateConfig } from "../../packages/framework/src/config/validate.ts";
import { ConfigError } from "../../packages/framework/src/config/errors.ts";
import type { FrameworkConfig } from "../../packages/framework/src/config/types.ts";
import type { ControllerEntry } from "../../packages/framework/src/controllers/loader.ts";

class FakeController {}

const entry = (name: string): ControllerEntry => ({
  name,
  load: async () => ({ default: FakeController }),
});

// config valide : on complète les champs obligatoires qui n'ont pas de défaut
const makeConfig = (controllers: ControllerEntry[]): FrameworkConfig => ({
  ...DEFAULT_CONFIG,
  auth: {
    ...DEFAULT_CONFIG.auth,
    jwt: { ...DEFAULT_CONFIG.auth.jwt, secret: "a".repeat(32) },
  },
  database: {
    user: "user",
    password: "password",
    host: "localhost",
    port: 5432,
    database: "test",
  },
  controllers,
});

describe("validateConfig (controllers)", () => {
  it("accepts a valid list of controllers", () => {
    expect(() => validateConfig(makeConfig([entry("A"), entry("B")]))).not.toThrow();
  });

  it("accepts an empty list", () => {
    expect(() => validateConfig(makeConfig([]))).not.toThrow();
  });

  it("rejects a value that is not an array", () => {
    const config = { ...makeConfig([]), controllers: {} } as unknown as FrameworkConfig;

    expect(() => validateConfig(config)).toThrow(ConfigError);
  });

  it("rejects an entry with an empty name", () => {
    expect(() => validateConfig(makeConfig([entry("")]))).toThrow(ConfigError);
  });

  it("rejects an entry without a load function", () => {
    const broken = { name: "A", load: "nope" } as unknown as ControllerEntry;

    expect(() => validateConfig(makeConfig([broken]))).toThrow(ConfigError);
  });

  it("rejects duplicate controller names", () => {
    expect(() => validateConfig(makeConfig([entry("A"), entry("A")]))).toThrow(/duplicate/);
  });
});