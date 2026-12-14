import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { testConnection } from "../../packages/framework/src/database/connection.ts";
import type { DatabaseConfig } from "../../packages/framework/src/config/types.ts";

const fake = vi.hoisted(() => ({
  config: undefined as unknown,
  connect: vi.fn(async () => undefined),
}));

vi.mock("pg", () => ({
  default: {
    Pool: function (config: unknown) {
      fake.config = config;
      return { connect: fake.connect };
    },
  },
}));

const databaseConfig: DatabaseConfig = {
  user: "test-user",
  password: "test-password",
  host: "db.example",
  port: 5433,
  database: "test-db",
};

describe("testConnection", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("creates a pool with the supplied settings and returns true on connect", async () => {
    const log = vi.spyOn(console, "log").mockImplementation(() => {});
    fake.connect.mockResolvedValue(undefined);

    await expect(testConnection(databaseConfig)).resolves.toBe(true);

    expect(fake.config).toEqual(databaseConfig);
    expect(log).toHaveBeenCalledWith("Connected to the database");
  });

  it.each([
    ["ECONNREFUSED", "Invalid port"],
    ["EBUSY", "Invalid hostname"],
    ["idk", "Invalid password"],
    ["28000", "Invalid user"],
    ["3D000", "Invalid database"],
    ["EOTHER", undefined],
  ])("returns false for connection failure %s", async (code, expectedReason) => {
    const log = vi.spyOn(console, "log").mockImplementation(() => {});
    fake.connect.mockRejectedValue(Object.assign(new Error("connection failed"), { code }));

    await expect(testConnection(databaseConfig)).resolves.toBe(false);

    expect(log).toHaveBeenCalledWith(
      `Failed to connect to the database: Error: connection failed`,
    );
    if (expectedReason !== undefined) expect(log).toHaveBeenCalledWith(expectedReason);
    else expect(log).toHaveBeenCalledTimes(4);
  });
});
