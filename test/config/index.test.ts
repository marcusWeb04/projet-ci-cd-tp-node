import { describe, expect, it } from "vitest";
import * as configModule from "@ohrapif/framework/config";
import { buildConnectionString } from "../../packages/framework/src/config/db-stringify.ts";
import { DEFAULT_CONFIG } from "../../packages/framework/src/config/default.ts";
import { defineConfig } from "../../packages/framework/src/config/define.ts";
import { ConfigError } from "../../packages/framework/src/config/errors.ts";

describe("config barrel", () => {
  it("re-exports the runtime API (same module instances)", () => {
    expect(configModule.ConfigError).toBe(ConfigError);
    expect(configModule.DEFAULT_CONFIG).toBe(DEFAULT_CONFIG);
    expect(configModule.defineConfig).toBe(defineConfig);
    expect(configModule.buildConnectionString).toBe(buildConnectionString);
  });
});
