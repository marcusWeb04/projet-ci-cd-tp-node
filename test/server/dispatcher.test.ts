import { afterEach, beforeEach, describe, expect, it, vi, type MockInstance } from "vitest";
import type http from "node:http";
import { createDispatcher } from "../../packages/framework/src/server/dispatcher.ts";
import type { Router } from "../../packages/framework/src/router/types.ts";

interface FakeMatch {
  controller: string;
  action: string;
  params: Record<string, string>;
}

const MATCH: FakeMatch = { controller: "UserController", action: "show", params: { id: "42" } };

function fakeRequest(overrides: { url?: string; method?: string; host?: string } = {}): http.IncomingMessage {
  const { url, method, host } = overrides;
  const headers: Record<string, string> = {};
  if (host !== undefined) headers.host = host;
  return { url, method, headers } as unknown as http.IncomingMessage;
}

function fakeResponse(): http.ServerResponse & { headersSent: boolean; writeHead: ReturnType<typeof vi.fn>; end: ReturnType<typeof vi.fn> } {
  return {
    headersSent: false,
    writeHead: vi.fn(),
    end: vi.fn(),
  } as unknown as http.ServerResponse & { headersSent: boolean; writeHead: ReturnType<typeof vi.fn>; end: ReturnType<typeof vi.fn> };
}

function dispatchWith(routerResult: FakeMatch | null, loadController: (name: string) => Promise<unknown>) {
  const routerMock = vi.fn(() => routerResult);
  const handle = createDispatcher({ router: routerMock as unknown as Router, loadController });
  return { handle, routerMock };
}

describe("createDispatcher", () => {
  let errorSpy: MockInstance;

  beforeEach(() => {
    errorSpy = vi.spyOn(console, "error").mockImplementation(() => {});
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("answers 404 with default url/method/host when the router has no match", async () => {
    const loadController = vi.fn(async () => ({}));
    const { handle, routerMock } = dispatchWith(null, loadController);
    const response = fakeResponse();

    await handle(fakeRequest(), response); // no url, no method, no host

    const call = routerMock.mock.calls[0] as unknown as [URL, string];
    expect(call[0]).toBeInstanceOf(URL);
    expect(call[0].href).toBe("http://localhost/");
    expect(call[1]).toBe("GET");
    expect(loadController).not.toHaveBeenCalled();
    expect(response.writeHead).toHaveBeenCalledTimes(1);
    expect(response.writeHead).toHaveBeenCalledWith(404, { "Content-Type": "application/json" });
    expect(response.end).toHaveBeenCalledTimes(1);
    expect(response.end).toHaveBeenCalledWith('{"error":"Route introuvable"}');
  });

  it("builds the route URL from the request target and the host header", async () => {
    const { handle, routerMock } = dispatchWith(null, vi.fn());
    const response = fakeResponse();

    await handle(fakeRequest({ url: "/v1/users?page=2", method: "POST", host: "api.example.com:8080" }), response);

    const call = routerMock.mock.calls[0] as unknown as [URL, string];
    expect(call[0].href).toBe("http://api.example.com:8080/v1/users?page=2");
    expect(call[1]).toBe("POST");
    expect(response.writeHead).toHaveBeenCalledWith(404, { "Content-Type": "application/json" });
  });

  it("answers 400 when the host header cannot produce a valid URL (requires the try/catch patch)", async () => {
    const loadController = vi.fn(async () => ({}));
    const { handle, routerMock } = dispatchWith(MATCH, loadController);
    const response = fakeResponse();

    await handle(fakeRequest({ url: "/", host: "" }), response);

    expect(routerMock).not.toHaveBeenCalled();
    expect(loadController).not.toHaveBeenCalled();
    expect(response.writeHead).toHaveBeenCalledWith(400, { "Content-Type": "application/json" });
    expect(response.end).toHaveBeenCalledWith('{"error":"Requête invalide"}');
  });

  it("instantiates the controller and awaits its action with request, response and params", async () => {
    const captured: { thisArg?: unknown; args?: unknown[]; ranAfterAwait?: boolean } = {};
    class FakeController {
      async show(request: unknown, response: unknown, params: unknown) {
        captured.thisArg = this;
        await new Promise((resolve) => setTimeout(resolve, 20));
        captured.args = [request, response, params];
        captured.ranAfterAwait = true;
      }
    }
    const loadController = vi.fn(async () => FakeController);
    const { handle } = dispatchWith(MATCH, loadController);
    const request = fakeRequest({ url: "/users/42", host: "localhost" });
    const response = fakeResponse();

    await handle(request, response);

    expect(loadController).toHaveBeenCalledWith("UserController");
    expect(captured.thisArg).toBeInstanceOf(FakeController);
    expect(captured.args).toEqual([request, response, MATCH.params]);
    expect(captured.ranAfterAwait).toBe(true); // proves the dispatcher awaited the action
    expect(response.writeHead).not.toHaveBeenCalled();
    expect(response.end).not.toHaveBeenCalled();
  });

  it("answers 500 when the matched action is not a function", async () => {
    class EmptyController {}
    const { handle } = dispatchWith(MATCH, vi.fn(async () => EmptyController));
    const response = fakeResponse();

    await handle(fakeRequest({ host: "localhost" }), response);

    expect(response.writeHead).toHaveBeenCalledWith(500, { "Content-Type": "application/json" });
    expect(response.end).toHaveBeenCalledWith(JSON.stringify({ error: 'Action "show" introuvable', type: "undefined" }));
    expect(errorSpy).not.toHaveBeenCalled(); // missing action is not an exception path
  });

  it("answers 500 and logs when the action throws before sending headers", async () => {
    const boom = new Error("boom");
    class ThrowingController {
      show(): never {
        throw boom;
      }
    }
    const { handle } = dispatchWith(MATCH, vi.fn(async () => ThrowingController));
    const response = fakeResponse();

    await handle(fakeRequest({ host: "localhost" }), response);

    expect(errorSpy).toHaveBeenCalledTimes(1);
    expect(errorSpy).toHaveBeenCalledWith(boom);
    expect(response.writeHead).toHaveBeenCalledTimes(1);
    expect(response.writeHead).toHaveBeenCalledWith(500, { "Content-Type": "application/json" });
    expect(response.end).toHaveBeenCalledTimes(1);
    expect(response.end).toHaveBeenCalledWith('{"error":"Erreur serveur"}');
  });

  it("does not rewrite headers when the action throws after responding has started", async () => {
    const boom = new Error("boom after headers");
    class ThrowingController {
      async show(_request: unknown, response: http.ServerResponse): Promise<never> {
        (response as unknown as { headersSent: boolean }).headersSent = true;
        throw boom;
      }
    }
    const { handle } = dispatchWith(MATCH, vi.fn(async () => ThrowingController));
    const response = fakeResponse();

    await handle(fakeRequest({ host: "localhost" }), response);

    expect(errorSpy).toHaveBeenCalledWith(boom);
    expect(response.writeHead).not.toHaveBeenCalled();
    expect(response.end).toHaveBeenCalledTimes(1);
    expect(response.end).toHaveBeenCalledWith('{"error":"Erreur serveur"}');
  });

  it("answers 500 when loading the controller itself fails", async () => {
    const boom = new Error("cannot load module");
    const { handle } = dispatchWith(MATCH, vi.fn(async () => { throw boom; }));
    const response = fakeResponse();

    await handle(fakeRequest({ host: "localhost" }), response);

    expect(errorSpy).toHaveBeenCalledWith(boom);
    expect(response.writeHead).toHaveBeenCalledWith(500, { "Content-Type": "application/json" });
    expect(response.end).toHaveBeenCalledWith('{"error":"Erreur serveur"}');
  });
});
