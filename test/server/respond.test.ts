import { describe, expect, it, vi } from "vitest";
import { createResponder } from "../../packages/framework/src/server/respond.ts";
import { defineConfig } from "../../packages/framework/src/config/define.ts";
import type { FrameworkConfig } from "../../packages/framework/src/config/types.ts";

const SECRET = "s".repeat(64);

function fakeResponse() {
  return {
    headersSent: false,
    writeHead: vi.fn(),
    end: vi.fn(),
  } as unknown as import("node:http").ServerResponse & { writeHead: ReturnType<typeof vi.fn>; end: ReturnType<typeof vi.fn> };
}

const securityConfig = (): FrameworkConfig => defineConfig({ auth: { jwt: { secret: SECRET } } });
const disabledConfig = (): FrameworkConfig =>
  defineConfig({ auth: { jwt: { secret: SECRET } }, securityHeaders: { enabled: false } });

describe("createResponder", () => {
  it("sends an empty response when the body is undefined", () => {
    const respond = createResponder(securityConfig());
    const res = fakeResponse();

    respond(res, 201);

    expect(res.writeHead).toHaveBeenCalledTimes(1);
    const headers = res.writeHead.mock.calls[0][1] as Record<string, string>;
    expect(headers["X-Frame-Options"]).toBe("DENY"); // security headers applied
    expect(Object.keys(headers)).not.toContain("Content-Type"); // no body → no content type
    expect(res.end).toHaveBeenCalledTimes(1);
    expect(res.end).toHaveBeenCalledWith();
  });

  it("sends an empty response when the body is null", () => {
    const respond = createResponder(securityConfig());
    const res = fakeResponse();

    respond(res, 200, null);

    expect(res.end).toHaveBeenCalledWith();
  });

  it("serializes falsy bodies instead of dropping them", () => {
    const respond = createResponder(securityConfig());
    const res = fakeResponse();

    respond(res, 200, false);

    expect(res.end).toHaveBeenCalledWith("false");
    expect(res.writeHead.mock.calls[0][1]).toHaveProperty("Content-Type", "application/json; charset=utf-8");
  });

  it("sends no body for 204 even when a body was given", () => {
    const respond = createResponder(securityConfig());
    const res = fakeResponse();

    respond(res, 204, { ignored: true });

    const headers = res.writeHead.mock.calls[0][1] as Record<string, string>;
    expect(res.writeHead).toHaveBeenCalledWith(204, expect.anything());
    expect(Object.keys(headers)).not.toContain("Content-Type");
    expect(res.end).toHaveBeenCalledWith();
  });

  it("sends no body for 304", () => {
    const respond = createResponder(securityConfig());
    const res = fakeResponse();

    respond(res, 304, { ignored: true });

    expect(res.end).toHaveBeenCalledWith();
  });

  it("serializes the body as JSON with content type and byte length", () => {
    const respond = createResponder(securityConfig());
    const res = fakeResponse();
    const body = { hello: "world" };

    respond(res, 200, body);

    expect(res.writeHead).toHaveBeenCalledWith(200, expect.objectContaining({
      "Content-Type": "application/json; charset=utf-8",
      "Content-Length": "17",
    }));
    expect(res.end).toHaveBeenCalledWith('{"hello":"world"}');
  });

  it("computes Content-Length in bytes, not characters", () => {
    const respond = createResponder(securityConfig());
    const res = fakeResponse();
    const body = { text: "héllo" }; // é = 2 bytes → 17 bytes for 16 chars

    respond(res, 200, body);

    const headers = res.writeHead.mock.calls[0][1] as Record<string, string>;
    expect(headers["Content-Length"]).toBe("17");
    expect(res.end).toHaveBeenCalledWith('{"text":"héllo"}');
  });

  it("merges extra headers over the security headers", () => {
    const respond = createResponder(securityConfig());
    const res = fakeResponse();

    respond(res, 200, { ok: true }, { "X-Request-Id": "abc" });

    const headers = res.writeHead.mock.calls[0][1] as Record<string, string>;
    expect(headers["X-Request-Id"]).toBe("abc");
    expect(headers["X-Content-Type-Options"]).toBe("nosniff");
  });

  it("lets extra headers override security headers, but not the JSON content type", () => {
    const respond = createResponder(securityConfig());
    const res = fakeResponse();

    respond(res, 200, { ok: true }, { "X-Frame-Options": "SAMEORIGIN", "Content-Type": "text/plain" });

    const headers = res.writeHead.mock.calls[0][1] as Record<string, string>;
    expect(headers["X-Frame-Options"]).toBe("SAMEORIGIN");
    expect(headers["Content-Type"]).toBe("application/json; charset=utf-8");
  });

  it("sends no security headers when they are disabled", () => {
    const respond = createResponder(disabledConfig());
    const res = fakeResponse();

    respond(res, 200);

    expect(res.writeHead).toHaveBeenCalledWith(200, {});
    expect(res.end).toHaveBeenCalledWith();
  });
});
