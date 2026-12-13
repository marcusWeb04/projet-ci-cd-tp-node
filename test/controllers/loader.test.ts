import { describe, expect, it } from "vitest";
import { loadController } from "../../packages/framework/src/controllers/loader.ts";

describe("loadController", () => {
  // Faudra changer le test pour degager l'exemple controller, attendre la refacto du code pour ca.
  it("resolves the default export of an existing controller", async () => {
    const controller = await loadController("ExempleController");
    expect(controller).toBeDefined();
    expect(typeof controller).toBe("function");
  });

  it("rejects when the controller module does not exist", async () => {
    await expect(loadController("DoesNotExist")).rejects.toThrow();
  });
});
