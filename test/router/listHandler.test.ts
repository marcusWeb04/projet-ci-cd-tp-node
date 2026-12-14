import { describe, expect, it } from "vitest";
import { addToList, removeFromList } from "../../packages/framework/src/utils/listHandler.ts";
import {
  addToList as addToRouterList,
  removeFromList as removeFromRouterList,
} from "../../packages/framework/src/router/listHandler.ts";

describe("addToList", () => {
  it("appends values that are not present, returning a new list", () => {
    const list = [1, 2];
    const result = addToList(list, 3);
    expect(result).toEqual([1, 2, 3]);
    expect(result).not.toBe(list);
    expect(list).toEqual([1, 2]);
  });

  it("returns the same list when the value is already present", () => {
    const list = [1, 2];
    expect(addToList(list, 2)).toBe(list);
  });

  it("uses strict equality", () => {
    expect(addToList(["1"], 1)).toEqual(["1", 1]);
  });
});

describe("removeFromList", () => {
  it("removes every occurrence and returns a new list", () => {
    const list = [1, 2, 1];
    const result = removeFromList(list, 1);
    expect(result).toEqual([2]);
    expect(result).not.toBe(list);
    expect(list).toEqual([1, 2, 1]);
  });

  it("returns an equal copy when the value is absent", () => {
    const list = [1, 2];
    const result = removeFromList(list, 3);
    expect(result).toEqual([1, 2]);
    expect(result).not.toBe(list);
  });
});

describe("router list helpers", () => {
  it("adds missing entries and leaves present entries unchanged", () => {
    const list = ["GET"];
    expect(addToRouterList(list, "POST")).toEqual(["GET", "POST"]);
    expect(addToRouterList(list, "GET")).toBe(list);
  });

  it("removes all matching entries", () => {
    expect(removeFromRouterList(["GET", "POST", "GET"], "GET")).toEqual(["POST"]);
  });
});
