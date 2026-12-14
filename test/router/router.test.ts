import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { addRoute, clearRoutes, listRoute, router } from "../../packages/framework/src/router/router.ts";
import { RouteInfo } from "../../packages/framework/src/router/types.ts";

function buildRoutes(): Record<string, RouteInfo[]> {
  clearRoutes();
  addRoute("ExempleController", { method: "GET",    path: "/exemple/ping",  name: "exemple_ping",    action: "ping" });
  addRoute("ExempleController", { method: "GET",    path: "/exemple",       name: "exemple_index",   action: "index" });
  addRoute("ExempleController", { method: "GET",    path: "/exemple/all",   name: "exemple_all",     action: "all" });
  addRoute("ExempleController", { method: "GET",    path: "/exemple/{id}",  name: "exemple_id",      action: "getId" });
  addRoute("ExempleController", { method: "POST",   path: "/exemple",       name: "exemple_add",     action: "add" });
  addRoute("ExempleController", { method: "PATCH",  path: "/exemple/{id}",  name: "exemple_patch",   action: "patch" });
  addRoute("ExempleController", { method: "PUT",    path: "/exemple/{id}",  name: "exemple_replace", action: "replace" });
  addRoute("ExempleController", { method: "DELETE", path: "/exemple/{id}",  name: "exemple_delete",  action: "remove" });
  const snapshot = structuredClone(listRoute);
  clearRoutes();
  return snapshot;
}

const ROUTE_LISTE = buildRoutes();

function resetRoutes(): void {
  for (const key of Object.keys(listRoute)) delete listRoute[key];
  Object.assign(listRoute, structuredClone(ROUTE_LISTE));
}

function route(controller: string, method: string, path: string, action: string): void {
  (listRoute[controller] ??= []).push({ method, path, action });
}

function request(target: string): URL {
  return new URL(`http://localhost${target}`);
}

beforeEach(resetRoutes);
afterEach(resetRoutes);

describe("router", () => {
  it("matches an exact static route", () => {
    expect(router(request("/exemple"), "GET")).toEqual({
      controller: "ExempleController",
      action: "index",
      params: {},
    });
  });

  it("prioritizes the static route over the dynamic one", () => {
    expect(router(request("/exemple/ping"), "GET")).toEqual({
      controller: "ExempleController",
      action: "ping",
      params: {},
    });
    expect(router(request("/exemple/all"), "GET")?.action).toBe("all");
  });

  it("extracts params from a dynamic route", () => {
    expect(router(request("/exemple/42"), "GET")).toEqual({
      controller: "ExempleController",
      action: "getId",
      params: { id: "42" },
    });
  });

  it("ignores the query string", () => {
    expect(router(request("/exemple/42?page=2"), "GET")?.params).toEqual({ id: "42" });
  });

  it("keeps percent-encoded segments as-is", () => {
    expect(router(request("/exemple/caf%C3%A9"), "GET")?.params).toEqual({ id: "caf%C3%A9" });
  });

  it("returns null for a path with extra segments", () => {
    expect(router(request("/exemple/42/extra"), "GET")).toBeNull();
  });

  it("returns null for a trailing slash", () => {
    expect(router(request("/exemple/"), "GET")).toBeNull();
  });

  it("returns null for an unknown path (skipping other methods)", () => {
    expect(router(request("/nope"), "GET")).toBeNull();
  });

  it("returns null when only the method differs", () => {
    expect(router(request("/exemple"), "PUT")).toBeNull();
  });

  it("matches static and dynamic routes for each method", () => {
    expect(router(request("/exemple"), "POST")?.action).toBe("add");
    expect(router(request("/exemple/7"), "PATCH")?.action).toBe("patch");
    expect(router(request("/exemple/7"), "PUT")?.action).toBe("replace");
    expect(router(request("/exemple/7"), "DELETE")?.action).toBe("remove");
  });

  it("compiles multi-param routes and skips later dynamics once one matched", () => {
    route("TestController", "GET", "/t/{id}", "one");
    route("TestController", "GET", "/t/{id}/{sub}", "two");

    expect(router(request("/t/1"), "GET")).toEqual({
      controller: "TestController",
      action: "one",
      params: { id: "1" },
    });
    expect(router(request("/t/1/2"), "GET")).toEqual({
      controller: "TestController",
      action: "two",
      params: { id: "1", sub: "2" },
    });
  });

  it("matches a tail parameter across multiple path segments", () => {
    route("TestController", "GET", "/files/{path+}", "read");

    expect(router(request("/files/a/b/c"), "GET")).toEqual({
      controller: "TestController",
      action: "read",
      params: { path: "a/b/c" },
    });
  });

  it("uses an empty value when a compiled route capture is missing", () => {
    route("TestController", "GET", "/fallback/{id}", "fallback");
    const nativeExec = RegExp.prototype.exec;
    const exec = vi.spyOn(RegExp.prototype, "exec").mockImplementation(function (
      this: RegExp,
      input: string,
    ) {
      if (this.source.includes("([^/]+)")) {
        return Object.assign(["/fallback/value", undefined], {
          index: 0,
          input,
          groups: undefined,
        }) as RegExpExecArray;
      }
      return nativeExec.call(this, input);
    });

    try {
      expect(router(request("/fallback/value"), "GET")?.params).toEqual({ id: "" });
    } finally {
      exec.mockRestore();
    }
  });

  it("keeps declaration order among competing dynamic routes", () => {
    route("TestController", "GET", "/t/{a}", "first");
    route("TestController", "GET", "/t/{b}", "second");

    expect(router(request("/t/9"), "GET")?.action).toBe("first");
  });

  it("does not treat dots in the path as regex wildcards (requires the escaping patch)", () => {
    route("TestController", "GET", "/t/v1.2/{id}", "versioned");

    expect(router(request("/t/v1.2/3"), "GET")).toEqual({
      controller: "TestController",
      action: "versioned",
      params: { id: "3" },
    });
    expect(router(request("/t/v1X2/3"), "GET")).toBeNull();
  });
});
