import { describe, expect, it } from "vitest";
import * as routerModule from "../../packages/framework/src/router/index.ts";
import { addToList, removeFromList } from "../../packages/framework/src/router/listHandler.ts";
import { listRoute, router } from "../../packages/framework/src/router/router.ts";

describe("router barrel", () => {
  it("re-exports the runtime API (same module instances)", () => {
    expect(routerModule.addToList).toBe(addToList);
    expect(routerModule.removeFromList).toBe(removeFromList);
    expect(routerModule.listRoute).toBe(listRoute);
    expect(routerModule.router).toBe(router);
  });
});
