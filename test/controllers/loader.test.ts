import { describe, expect, it, vi } from "vitest";
import { createControllerLoader } from "../../packages/framework/src/controllers/loader.ts";
import type { ControllerEntry } from "../../packages/framework/src/controllers/loader.ts";

// faux contrôleur utilisé à la place d'un vrai fichier de l'app
class FakeController {
  index(): void {}
}

const makeEntry = (name: string): ControllerEntry => ({
  name,
  load: async () => ({ default: FakeController }),
});

describe("createControllerLoader", () => {
  it("resolves the default export of a registered controller", async () => {
    const loadController = createControllerLoader([makeEntry("FakeController")]);

    const controller = await loadController("FakeController");

    expect(typeof controller).toBe("function");
    expect(controller).toBe(FakeController);
  });

  it("rejects when the controller is not registered", async () => {
    const loadController = createControllerLoader([makeEntry("FakeController")]);

    await expect(loadController("DoesNotExist")).rejects.toThrow("Unknown controller");
  });

  it("rejects every name when no controller is registered", async () => {
    const loadController = createControllerLoader([]);

    await expect(loadController("FakeController")).rejects.toThrow();
  });

  it("does not resolve names that look like a path", async () => {
    const loadController = createControllerLoader([makeEntry("FakeController")]);

    await expect(loadController("../FakeController")).rejects.toThrow();
    await expect(loadController("constructor")).rejects.toThrow();
  });

  it("loads the module only once and serves the next calls from the cache", async () => {
    const load = vi.fn(async () => ({ default: FakeController }));
    const loadController = createControllerLoader([{ name: "FakeController", load }]);

    await loadController("FakeController");
    await loadController("FakeController");

    expect(load).toHaveBeenCalledTimes(1);
  });

  it("does not load a module before it is requested (lazy loading)", () => {
    const load = vi.fn(async () => ({ default: FakeController }));
    createControllerLoader([{ name: "FakeController", load }]);

    expect(load).not.toHaveBeenCalled();
  });
});