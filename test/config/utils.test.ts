import { describe, expect, it } from "vitest";
import { deepFreeze, deepMerge, isPlainObject } from "../../packages/framework/src/config/utils.ts";

describe("isPlainObject", () => {
  it("accepts object literals", () => {
    expect(isPlainObject({})).toBe(true);
    expect(isPlainObject({ a: 1 })).toBe(true);
  });

  it("accepts prototype-less objects", () => {
    expect(isPlainObject(Object.create(null))).toBe(true);
  });

  it("rejects primitives", () => {
    expect(isPlainObject(42)).toBe(false);
    expect(isPlainObject("x")).toBe(false);
    expect(isPlainObject(undefined)).toBe(false);
    expect(isPlainObject(true)).toBe(false);
  });

  it("rejects null", () => {
    expect(isPlainObject(null)).toBe(false);
  });

  it("rejects arrays", () => {
    expect(isPlainObject([])).toBe(false);
    expect(isPlainObject([1])).toBe(false);
  });

  it("rejects class instances", () => {
    expect(isPlainObject(new Date())).toBe(false);
    expect(isPlainObject(new Map())).toBe(false);
  });
});

describe("deepMerge", () => {
  const base = { a: 1, nested: { b: 1, c: 2 }, list: [1, 2] };

  it("returns the base untouched when the patch is not a plain object", () => {
    for (const patch of [null, undefined, 42, "x", [1], true]) {
      expect(deepMerge(base, patch)).toBe(base);
    }
  });

  it("returns a new object even for an empty patch", () => {
    const merged = deepMerge(base, {});
    expect(merged).not.toBe(base);
    expect(merged).toEqual(base);
  });

  it("replaces scalar values", () => {
    expect(deepMerge(base, { a: 9 })).toEqual({ ...base, a: 9 });
  });

  it("adds keys absent from the base", () => {
    expect(deepMerge(base, { extra: "x" })).toEqual({ ...base, extra: "x" });
  });

  it("merges nested plain objects recursively", () => {
    const merged = deepMerge(base, { nested: { b: 9 } });
    expect(merged.nested).toEqual({ b: 9, c: 2 });
    expect(merged.nested).not.toBe(base.nested);
  });

  it("replaces (instead of merging) when the base value is not a plain object", () => {
    const patchValue = { deep: true };
    expect(deepMerge(base, { a: patchValue }).a).toBe(patchValue);
  });

  it("clones arrays coming from the patch", () => {
    const patch = { list: [7, 8] };
    const merged = deepMerge(base, patch);
    expect(merged.list).toEqual([7, 8]);
    expect(merged.list).not.toBe(patch.list);
  });

  it("assigns non-plain, non-array values by reference", () => {
    const date = new Date(0);
    expect(deepMerge(base, { a: date }).a).toBe(date);
  });

  it("skips undefined values in the patch", () => {
    const merged = deepMerge(base, { a: undefined, nested: undefined });
    expect(merged).toEqual(base);
    expect(merged.nested).toBe(base.nested);
  });

  it("does not mutate the base", () => {
    const snapshot = structuredClone(base);
    deepMerge(base, { a: 9, nested: { b: 9 }, list: [3] });
    expect(base).toEqual(snapshot);
  });
});

describe("deepFreeze", () => {
  it("returns primitives and null unchanged", () => {
    expect(deepFreeze(42)).toBe(42);
    expect(deepFreeze("x")).toBe("x");
    expect(deepFreeze(null)).toBe(null);
    expect(deepFreeze(undefined)).toBe(undefined);
  });

  it("returns the same reference for objects", () => {
    const value = { a: 1 };
    expect(deepFreeze(value)).toBe(value);
  });

  it("freezes objects, nested objects and arrays at every level", () => {
    const value = deepFreeze({ a: { b: 1 }, list: [{ c: 2 }], s: "x" });
    expect(Object.isFrozen(value)).toBe(true);
    expect(Object.isFrozen(value.a)).toBe(true);
    expect(Object.isFrozen(value.list)).toBe(true);
    expect(Object.isFrozen(value.list[0])).toBe(true);
  });

  it("makes mutations impossible (strict mode)", () => {
    const value = deepFreeze({ a: { b: 1 }, list: [1], s: "x" });
    expect(() => { value.a.b = 2; }).toThrow(TypeError);
    expect(() => { value.list.push(2); }).toThrow(TypeError);
    expect(() => { value.s = "y"; }).toThrow(TypeError);
  });
});
