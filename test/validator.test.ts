import { describe, expect, it } from "vitest";
import { ValidationError } from "../packages/framework/src/http/errors.ts";
import { s, validate } from "../packages/framework/src/validator.ts";

function expectFieldError(run: () => unknown, field: string, message: string): void {
  try {
    run();
  } catch (error) {
    expect(error).toBeInstanceOf(ValidationError);
    if (error instanceof ValidationError) {
      expect(error.details).toEqual({ [field]: [message] });
    }
    return;
  }
  throw new Error("expected validation to fail");
}

describe("string schemas", () => {
  it("validates type, requiredness, lengths, patterns and normalized email values", () => {
    expect(() => validate(s.string(), undefined)).toThrow(ValidationError);
    expectFieldError(() => validate(s.string(), null), "", "est requis");
    expectFieldError(() => validate(s.string(), 1), "", "doit être une chaîne de caractères");
    expectFieldError(() => validate(s.string().min(3), "ab"), "", "doit contenir au moins 3 caractères");
    expectFieldError(() => validate(s.string().max(2), "abc"), "", "doit contenir au plus 2 caractères");
    expectFieldError(() => validate(s.string().pattern(/^[a-z]+$/), "abc1"), "", "format invalide");
    expectFieldError(() => validate(s.string().email(), "not-an-email"), "", "email invalide");
    expectFieldError(() => validate(s.string().email(), `${"a".repeat(250)}@b.com`), "", "email invalide");
    expect(validate(s.string().trim(), "  value  ")).toBe("value");
    expect(validate(s.string().email(), "  USER@Example.COM  ")).toBe("user@example.com");
  });

  it("supports optional values and defaults for missing values", () => {
    const optional = s.string().optional();
    const withDefault = s.string().default("fallback");

    expect(validate(optional, undefined)).toBeUndefined();
    expect(validate(optional, null)).toBeUndefined();
    expect(validate(optional, "provided")).toBe("provided");
    expect(validate(withDefault, undefined)).toBe("fallback");
    expect(validate(withDefault, null)).toBe("fallback");
    expect(validate(withDefault, "provided")).toBe("provided");
  });

  it("supports optional object values", () => {
    const optional = s.object({ name: s.string() }).optional();
    expect(validate(optional, undefined)).toBeUndefined();
    expect(validate(optional, { name: "Ada" })).toEqual({ name: "Ada" });
  });
});

describe("number schemas", () => {
  it("accepts finite numeric strings and validates integer and range constraints", () => {
    expect(validate(s.number(), 12)).toBe(12);
    expect(validate(s.number(), " 1.5 ")).toBe(1.5);
    expectFieldError(() => validate(s.number(), undefined), "", "est requis");
    expectFieldError(() => validate(s.number(), ""), "", "doit être un nombre");
    expectFieldError(() => validate(s.number(), Number.NaN), "", "doit être un nombre");
    expectFieldError(() => validate(s.number(), {}), "", "doit être un nombre");
    expectFieldError(() => validate(s.integer(), 1.5), "", "doit être un entier");
    expectFieldError(() => validate(s.number().min(2), 1), "", "doit être ≥ 2");
    expectFieldError(() => validate(s.number().max(2), 3), "", "doit être ≤ 2");
    expectFieldError(() => validate(s.number().positive(), 0), "", "doit être ≥ 1e-9");
    expect(validate(s.number().positive(), 1)).toBe(1);
    expect(validate(s.number().nonNegative(), 0)).toBe(0);
    expectFieldError(() => validate(s.number().nonNegative(), -1), "", "doit être ≥ 0");
  });

  it("supports optional values and defaults", () => {
    expect(validate(s.number().optional(), null)).toBeUndefined();
    expect(validate(s.integer().default(4), undefined)).toBe(4);
    expect(validate(s.integer().default(4), "5")).toBe(5);
  });
});

describe("boolean and enum schemas", () => {
  it("accepts booleans and their string representations", () => {
    expect(validate(s.boolean(), true)).toBe(true);
    expect(validate(s.boolean(), false)).toBe(false);
    expect(validate(s.boolean(), "true")).toBe(true);
    expect(validate(s.boolean(), "false")).toBe(false);
    expectFieldError(() => validate(s.boolean(), null), "", "est requis");
    expectFieldError(() => validate(s.boolean(), "yes"), "", "doit être un booléen");
    expect(validate(s.boolean().optional(), undefined)).toBeUndefined();
    expect(validate(s.boolean().default(true), null)).toBe(true);
  });

  it("restricts enum values and supports optional/default wrappers", () => {
    const role = s.enum(["admin", "user"] as const);

    expect(validate(role, "admin")).toBe("admin");
    expectFieldError(() => validate(role, "guest"), "", "doit être l'une des valeurs: admin, user");
    expect(() => validate(role, 1)).toThrow(ValidationError);
    expectFieldError(() => validate(role, undefined), "", "est requis");
    expect(validate(role.optional(), null)).toBeUndefined();
    expect(validate(role.default("user"), undefined)).toBe("user");
  });
});

describe("array schemas", () => {
  it("checks array type and length bounds", () => {
    const tags = s.array(s.string()).min(1).max(2);

    expect(validate(tags, ["one", "two"])).toEqual(["one", "two"]);
    expectFieldError(() => validate(tags, undefined), "", "est requis");
    expectFieldError(() => validate(tags, "one"), "", "doit être un tableau");
    expectFieldError(() => validate(tags, []), "", "doit contenir au moins 1 éléments");
    expectFieldError(() => validate(tags, ["one", "two", "three"]), "", "doit contenir au plus 2 éléments");
    expect(validate(s.array(s.string()).optional(), null)).toBeUndefined();
    expect(validate(s.array(s.string()).default(["fallback"]), undefined)).toEqual(["fallback"]);
  });

  it("aggregates indexed item errors and rethrows non-validation exceptions", () => {
    const error = (() => {
      try {
        validate(s.array(s.string().min(3)), ["a", "b"]);
      } catch (caught) {
        return caught as ValidationError;
      }
      throw new Error("expected validation to fail");
    })();
    expect(error.details).toEqual({ "[0]": ["doit contenir au moins 3 caractères"], "[1]": ["doit contenir au moins 3 caractères"] });

    const schema = s.array({
      _output: "",
      parse: () => { throw new Error("unexpected"); },
    });
    expect(() => validate(schema, ["value"])).toThrow("unexpected");

    const emptyDetails = new ValidationError([]);
    Object.defineProperty(emptyDetails, "details", { value: undefined });
    const noDetails = s.array({
      _output: "",
      parse: () => { throw emptyDetails; },
    });
    expect(validate(noDetails, ["value"])).toEqual([]);
  });
});

describe("object schemas", () => {
  it("parses declared fields, omits undefined optional values, and strips unknown keys", () => {
    const schema = s.object({
      name: s.string().trim(),
      nickname: s.string().optional(),
      active: s.boolean().default(true),
    });

    expect(validate(schema, { name: " Alice ", unknown: true })).toEqual({
      name: "Alice",
      active: true,
    });
    expect(validate(schema, { name: "Bob", nickname: null, active: false })).toEqual({
      name: "Bob",
      active: false,
    });
  });

  it("validates plain objects and aggregates nested field errors", () => {
    const schema = s.object({
      profile: s.object({
        email: s.string().email(),
        age: s.integer().min(18),
      }),
    });

    expectFieldError(() => validate(schema, undefined), "", "est requis");
    expectFieldError(() => validate(schema, null), "", "est requis");
    expectFieldError(() => validate(schema, []), "", "doit être un objet");
    expectFieldError(() => validate(schema, "profile"), "", "doit être un objet");

    try {
      validate(schema, { profile: { email: "bad", age: 12 }, ignored: true });
      throw new Error("expected validation to fail");
    } catch (error) {
      expect(error).toBeInstanceOf(ValidationError);
      expect((error as ValidationError).details).toEqual({
        "profile.email": ["email invalide"],
        "profile.age": ["doit être ≥ 18"],
      });
    }

    expect(validate(s.object({ value: s.string() }), { value: "ok" })).toEqual({ value: "ok" });
  });

  it("preserves unexpected errors raised by a custom child schema", () => {
    const schema = s.object({
      value: {
        _output: "",
        parse: () => { throw new Error("unexpected"); },
      },
    });
    expect(() => validate(schema, { value: "input" })).toThrow("unexpected");

    const emptyDetails = new ValidationError([]);
    Object.defineProperty(emptyDetails, "details", { value: undefined });
    const noDetails = s.object({
      value: {
        _output: "",
        parse: () => { throw emptyDetails; },
      },
    });
    expect(validate(noDetails, { value: "input" })).toEqual({});
  });
});
