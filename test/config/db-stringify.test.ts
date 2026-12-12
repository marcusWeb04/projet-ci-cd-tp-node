import { describe, expect, it } from "vitest";
import { buildConnectionString } from "../../packages/framework/src/config/db-stringify.ts";
import { DEFAULT_CONFIG } from "../../packages/framework/src/config/default.ts";
import type { DatabaseConfig } from "../../packages/framework/src/config/types.ts";

const database = (overrides: Partial<DatabaseConfig> = {}): DatabaseConfig => ({
  ...DEFAULT_CONFIG.database,
  ...overrides,
});

describe("buildConnectionString", () => {
  it("builds a postgres URL from the default settings", () => {
    expect(buildConnectionString(database())).toBe("postgres://postgres:98765432@0.0.0.0:5432/app");
  });

  it("honours a custom driver", () => {
    expect(buildConnectionString(database(), "mysql")).toBe("mysql://postgres:98765432@0.0.0.0:5432/app");
  });

  it("omits credentials when the password is empty", () => {
    expect(buildConnectionString(database({ password: "" }))).toBe("postgres://postgres@0.0.0.0:5432/app");
  });

  it("URL-encodes the user and the password", () => {
    const config = database({ user: "us er", password: "p@ss/w:rd?" });
    expect(buildConnectionString(config)).toBe("postgres://us%20er:p%40ss%2Fw%3Ard%3F@0.0.0.0:5432/app");
  });

  it("encodes special and non-ASCII characters in credentials", () => {
    const config = database({ user: "utilisateur", password: "pa$$é" });
    expect(buildConnectionString(config)).toBe("postgres://utilisateur:pa%24%24%C3%A9@0.0.0.0:5432/app");
  });
});
