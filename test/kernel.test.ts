import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { Kernel, createKernel } from "../packages/framework/src/kernel.ts";
import { defineConfig } from "../packages/framework/src/config/define.ts";
import { DEFAULT_CONFIG } from "../packages/framework/src/config/default.ts";
import { testConnection } from "../packages/framework/src/database/connection.ts";
import type { FrameworkConfig } from "../packages/framework/src/config/types.ts";

const mocks = vi.hoisted(() => ({
  createServer: vi.fn(),
  testConnection: vi.fn(),
}));

vi.mock("node:http", async (importOriginal) => {
  const actual = await importOriginal<typeof import("node:http")>();
  return {
    ...actual,
    createServer: mocks.createServer,
    default: { ...actual, createServer: mocks.createServer },
  };
});

vi.mock("../packages/framework/src/database/connection.ts", () => ({
  testConnection: mocks.testConnection,
}));

const SECRET = "sssszzzz11112222----sssszzzz11112222----";

const validConfig = (): FrameworkConfig =>
  defineConfig({ auth: { jwt: { secret: SECRET } }, server: { host: "127.0.0.1", port: 4321 } });

function makeFakeServer() {
  return {
    once: vi.fn(),
    off: vi.fn(),
    listen: vi.fn((_port: number, _host: string, cb: () => void) => cb()),
    close: vi.fn((cb: () => void) => cb()),
  };
}

describe("Kernel", () => {
  const registered = new Map<string, (payload?: unknown) => void>();
  const realProcessOnce = process.once.bind(process);
  let logSpy: ReturnType<typeof vi.spyOn>;

  beforeEach(() => {
    if (!vi.isMockFunction(testConnection)) {
      throw new Error(
        "database/connection.ts was not mocked — the vi.mock path does not match the module kernel.ts imports",
      );
    }
    vi.mocked(testConnection).mockReset();
    mocks.createServer.mockReset();
    registered.clear();
    logSpy = vi.spyOn(console, "log").mockImplementation(() => {});
    vi.spyOn(process, "once").mockImplementation(((event: string, listener: never) => {
      if (event === "SIGINT" || event === "SIGTERM") {
        registered.set(event, listener as (payload?: unknown) => void);
        return process;
      }
      return realProcessOnce(event, listener);
    }) as unknown as typeof process.once);
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("rejects an invalid configuration at construction", () => {
    expect(() => new Kernel(structuredClone(DEFAULT_CONFIG) as FrameworkConfig)).toThrow();
    expect(() => new Kernel(structuredClone(DEFAULT_CONFIG) as FrameworkConfig)).toThrow("auth.jwt.secret");
  });

  it("exposes the config and the shared router", () => {
    const kernel = createKernel(validConfig());
    expect(kernel).toBeInstanceOf(Kernel);
    expect(kernel.config.server.port).toBe(4321);
    expect(typeof kernel.router).toBe("function");
  });

  it("boot() tests the database once and succeeds", async () => {
    mocks.testConnection.mockResolvedValue(true);
    const kernel = createKernel(validConfig());

    await kernel.boot();
    await kernel.boot();

    expect(mocks.testConnection).toHaveBeenCalledTimes(1);
    expect(mocks.testConnection).toHaveBeenCalledWith(kernel.config.database);
  });

  it("boot() throws when the database is unreachable", async () => {
    mocks.testConnection.mockResolvedValue(false);
    const kernel = createKernel(validConfig());

    await expect(kernel.boot()).rejects.toThrow("Database connection failed");
  });

  it("listen() boots, creates the server, listens and installs signal handlers", async () => {
    mocks.testConnection.mockResolvedValue(true);
    const server = makeFakeServer();
    mocks.createServer.mockImplementation(() => server);
    const kernel = createKernel(validConfig());

    await kernel.listen();

    expect(mocks.testConnection).toHaveBeenCalledTimes(1);
    expect(mocks.createServer).toHaveBeenCalledTimes(1);
    const [handler] = mocks.createServer.mock.calls[0] as [unknown];
    expect(typeof handler).toBe("function"); // the request dispatcher
    expect(server.once).toHaveBeenCalledWith("error", expect.any(Function));
    expect(server.listen).toHaveBeenCalledWith(4321, "127.0.0.1", expect.any(Function));
    expect(server.off).toHaveBeenCalledWith("error", expect.any(Function));
    expect(registered.has("SIGINT")).toBe(true);
    expect(registered.has("SIGTERM")).toBe(true);
    expect(logSpy).toHaveBeenCalledWith("Server listening on http://127.0.0.1:4321");
  });

  it("listen() is a no-op when the server already exists", async () => {
    mocks.testConnection.mockResolvedValue(true);
    const server = makeFakeServer();
    mocks.createServer.mockImplementation(() => server);
    const kernel = createKernel(validConfig());

    await kernel.listen();
    await kernel.listen();

    expect(mocks.createServer).toHaveBeenCalledTimes(1);
    expect(mocks.testConnection).toHaveBeenCalledTimes(1);
  });

  it("does not register duplicate signal handlers after restarting the server", async () => {
    mocks.testConnection.mockResolvedValue(true);
    const server = makeFakeServer();
    mocks.createServer.mockImplementation(() => server);
    const kernel = createKernel(validConfig());

    await kernel.listen();
    await kernel.shutdown();
    await kernel.listen();

    expect(registered.has("SIGINT")).toBe(true);
    expect([...registered.keys()]).toEqual(["SIGINT", "SIGTERM"]);
    expect(mocks.createServer).toHaveBeenCalledTimes(2);
  });

  it("listen() rejects and does not attach handlers when the server errors", async () => {
    mocks.testConnection.mockResolvedValue(true);
    const server = makeFakeServer();
    server.listen.mockImplementation(() => {
      const [_event, onError] = server.once.mock.calls[0] as unknown as [string, (err: Error) => void];
      onError(new Error("listen EADDRINUSE 127.0.0.1:4321"));
    });
    mocks.createServer.mockImplementation(() => server);
    const kernel = createKernel(validConfig());

    await expect(kernel.listen()).rejects.toThrow(/EADDRINUSE/);
    expect(server.off).not.toHaveBeenCalled();
    expect(registered.has("SIGINT")).toBe(false);
  });

  it("shutdown() without a started server resolves immediately", async () => {
    const kernel = createKernel(validConfig());
    await expect(kernel.shutdown()).resolves.toBeUndefined();
  });

  it("shutdown() closes the server and is idempotent", async () => {
    mocks.testConnection.mockResolvedValue(true);
    const server = makeFakeServer();
    mocks.createServer.mockImplementation(() => server);
    const kernel = createKernel(validConfig());

    await kernel.listen();
    await kernel.shutdown();
    await kernel.shutdown();

    expect(server.close).toHaveBeenCalledTimes(1);
  });

  it("the SIGINT handler triggers a shutdown", async () => {
    mocks.testConnection.mockResolvedValue(true);
    const server = makeFakeServer();
    mocks.createServer.mockImplementation(() => server);
    const kernel = createKernel(validConfig());
    const exitSpy = vi.spyOn(process, "exit").mockImplementation(() => undefined as never);

    await kernel.listen();
    registered.get("SIGINT")?.();
    await new Promise((resolve) => setImmediate(resolve));

    expect(server.close).toHaveBeenCalledTimes(1);
    expect(exitSpy).toHaveBeenCalledWith(0);
    expect(kernel.config).toBeDefined();
  });
});
