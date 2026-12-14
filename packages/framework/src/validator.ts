// validator.ts — bibliothèque de validation maison (sujet § 2.6)
// Toute donnée externe est unknown ; le validateur la convertit vers le type T
// attendu par le contrôleur, ou lève ValidationError (422, détails champ par champ).
// Contrat de nettoyage : seules les clés déclarées dans le schéma survivent.

import { ValidationError } from "./http/errors.js";
import type { FieldError } from "./http/errors.js";

// Re-export pour que l'index du framework puisse exporter FieldError depuis validator.
export type { FieldError } from "./http/errors.js";

// === Types publics ===

export interface Schema<T> {
  /** Phantom type marker — jamais lu à l'exécution. */
  readonly _output: T;
  parse(value: unknown, path: string): T;
}

export type infer<S> = S extends Schema<infer T> ? T : never;

// === Helpers internes ===

function isPlainObject(v: unknown): v is Record<string, unknown> {
  return typeof v === "object" && v !== null && !Array.isArray(v);
}

/** Lève une ValidationError avec un seul FieldError. */
function fail(field: string, message: string): never {
  throw new ValidationError([{ field, message }]);
}

/** Convertit Record<string, string[]> (format details de HttpError) en FieldError[]. */
function detailsToFieldErrors(details: Record<string, string[]>): FieldError[] {
  const out: FieldError[] = [];
  for (const [field, messages] of Object.entries(details)) {
    for (const msg of messages) out.push({ field, message: msg });
  }
  return out;
}

// === Wrappers optional / default ===
// ATTENTION : erasableSyntaxOnly interdit les parameter properties.
// On déclare explicitement les champs privés.

class OptionalSchema<T> implements Schema<T | undefined> {
  readonly _output!: T | undefined;
  private readonly inner: Schema<T>;

  constructor(inner: Schema<T>) {
    this.inner = inner;
  }

  parse(value: unknown, path: string): T | undefined {
    if (value === undefined || value === null) return undefined;
    return this.inner.parse(value, path);
  }
}

class DefaultSchema<T> implements Schema<T> {
  readonly _output!: T;
  private readonly inner: Schema<T>;
  private readonly defaultValue: T;

  constructor(inner: Schema<T>, defaultValue: T) {
    this.inner = inner;
    this.defaultValue = defaultValue;
  }

  parse(value: unknown, path: string): T {
    if (value === undefined || value === null) return this.defaultValue;
    return this.inner.parse(value, path);
  }
}

// === String ===

export class StringSchema implements Schema<string> {
  readonly _output!: string;
  private _min = 0;
  private _max = Number.POSITIVE_INFINITY;
  private _pattern?: RegExp;
  private _email = false;
  private _trim = false;

  min(n: number): this { this._min = n; return this; }
  max(n: number): this { this._max = n; return this; }
  pattern(re: RegExp): this { this._pattern = re; return this; }
  email(): this { this._email = true; this._trim = true; return this; }
  trim(): this { this._trim = true; return this; }

  optional(): Schema<string | undefined> { return new OptionalSchema(this); }
  default(value: string): Schema<string> { return new DefaultSchema(this, value); }

  parse(value: unknown, path: string): string {
    if (value === undefined || value === null) fail(path, "est requis");
    if (typeof value !== "string") fail(path, "doit être une chaîne de caractères");

    let v = this._trim ? value.trim() : value;

    if (this._email) {
      v = v.trim().toLowerCase();
      if (v.length > 255 || !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v)) {
        fail(path, "email invalide");
      }
    }
    if (v.length < this._min) fail(path, `doit contenir au moins ${this._min} caractères`);
    if (v.length > this._max) fail(path, `doit contenir au plus ${this._max} caractères`);
    if (this._pattern !== undefined && !this._pattern.test(v)) fail(path, "format invalide");

    return v;
  }
}

// === Number / Integer ===

export class NumberSchema implements Schema<number> {
  readonly _output!: number;
  private _min = Number.NEGATIVE_INFINITY;
  private _max = Number.POSITIVE_INFINITY;
  private readonly _integer: boolean;

  constructor(integer = false) {
    this._integer = integer;
  }

  min(n: number): this { this._min = n; return this; }
  max(n: number): this { this._max = n; return this; }
  positive(): this { this._min = 1e-9; return this; }
  nonNegative(): this { this._min = 0; return this; }

  optional(): Schema<number | undefined> { return new OptionalSchema(this); }
  default(value: number): Schema<number> { return new DefaultSchema(this, value); }

  parse(value: unknown, path: string): number {
    if (value === undefined || value === null) fail(path, "est requis");

    let n: number;
    if (typeof value === "number") {
      n = value;
    } else if (typeof value === "string" && value.trim() !== "" && Number.isFinite(Number(value))) {
      n = Number(value);
    } else {
      fail(path, "doit être un nombre");
    }

    if (Number.isNaN(n)) fail(path, "doit être un nombre");
    if (this._integer && !Number.isInteger(n)) fail(path, "doit être un entier");
    if (n < this._min) fail(path, `doit être ≥ ${this._min}`);
    if (n > this._max) fail(path, `doit être ≤ ${this._max}`);

    return n;
  }
}

// === Boolean ===

export class BooleanSchema implements Schema<boolean> {
  readonly _output!: boolean;
  optional(): Schema<boolean | undefined> { return new OptionalSchema(this); }
  default(value: boolean): Schema<boolean> { return new DefaultSchema(this, value); }

  parse(value: unknown, path: string): boolean {
    if (value === undefined || value === null) fail(path, "est requis");
    if (typeof value === "boolean") return value;
    if (value === "true") return true;
    if (value === "false") return false;
    fail(path, "doit être un booléen");
  }
}

// === Enum ===

export class EnumSchema<T extends string> implements Schema<T> {
  readonly _output!: T;
  private readonly values: readonly T[];

  constructor(values: readonly T[]) {
    this.values = values;
  }

  optional(): Schema<T | undefined> { return new OptionalSchema(this); }
  default(value: T): Schema<T> { return new DefaultSchema(this, value); }

  parse(value: unknown, path: string): T {
    if (value === undefined || value === null) fail(path, "est requis");
    if (typeof value !== "string" || !this.values.includes(value as T)) {
      fail(path, `doit être l'une des valeurs: ${this.values.join(", ")}`);
    }
    return value as T;
  }
}

// === Array ===

export class ArraySchema<T> implements Schema<T[]> {
  readonly _output!: T[];
  private readonly element: Schema<T>;
  private _minLen = 0;
  private _maxLen = Number.POSITIVE_INFINITY;

  constructor(element: Schema<T>) {
    this.element = element;
  }

  min(n: number): this { this._minLen = n; return this; }
  max(n: number): this { this._maxLen = n; return this; }

  optional(): Schema<T[] | undefined> { return new OptionalSchema(this); }
  default(value: T[]): Schema<T[]> { return new DefaultSchema(this, value); }

  parse(value: unknown, path: string): T[] {
    if (value === undefined || value === null) fail(path, "est requis");
    if (!Array.isArray(value)) fail(path, "doit être un tableau");
    if (value.length < this._minLen) fail(path, `doit contenir au moins ${this._minLen} éléments`);
    if (value.length > this._maxLen) fail(path, `doit contenir au plus ${this._maxLen} éléments`);

    const results: T[] = [];
    const errors: FieldError[] = [];

    for (let i = 0; i < value.length; i++) {
      try {
        results.push(this.element.parse(value[i], `${path}[${i}]`));
      } catch (e) {
        if (e instanceof ValidationError) {
          if (e.details) errors.push(...detailsToFieldErrors(e.details));
        } else {
          throw e;
        }
      }
    }

    if (errors.length > 0) throw new ValidationError(errors);
    return results;
  }
}

// === Object ===

type ObjectShape = Record<string, Schema<any>>;

type ObjectType<S extends ObjectShape> = {
  [K in keyof S as S[K] extends Schema<infer T>
    ? (undefined extends T ? never : K)
    : K]: S[K] extends Schema<infer T> ? Exclude<T, undefined> : never;
} & {
  [K in keyof S as S[K] extends Schema<infer T>
    ? (undefined extends T ? K : never)
    : never]?: S[K] extends Schema<infer T> ? Exclude<T, undefined> : never;
};

export class ObjectSchema<S extends ObjectShape> implements Schema<ObjectType<S>> {
  readonly _output!: ObjectType<S>;
  private readonly shape: S;

  constructor(shape: S) {
    this.shape = shape;
  }

  optional(): Schema<ObjectType<S> | undefined> { return new OptionalSchema(this); }

  parse(value: unknown, path: string): ObjectType<S> {
    if (value === undefined || value === null) fail(path, "est requis");
    if (!isPlainObject(value)) fail(path, "doit être un objet");

    const result: Record<string, unknown> = {};
    const errors: FieldError[] = [];

    for (const [key, schema] of Object.entries(this.shape)) {
      const subPath = path ? `${path}.${key}` : key;
      try {
        const v = schema.parse((value as Record<string, unknown>)[key], subPath);
        if (v !== undefined) result[key] = v;
      } catch (e) {
        if (e instanceof ValidationError) {
          if (e.details) errors.push(...detailsToFieldErrors(e.details));
        } else {
          throw e;
        }
      }
    }

    if (errors.length > 0) throw new ValidationError(errors);
    return result as ObjectType<S>;
  }
}

// === Builder entry point ===

export const s = {
  string: () => new StringSchema(),
  number: () => new NumberSchema(false),
  integer: () => new NumberSchema(true),
  boolean: () => new BooleanSchema(),
  enum: <T extends string>(values: readonly T[]) => new EnumSchema<T>(values),
  array: <T>(element: Schema<T>) => new ArraySchema<T>(element),
  object: <S extends ObjectShape>(shape: S) => new ObjectSchema<S>(shape),
};

/** Valide une valeur inconnue contre un schéma. Lève ValidationError si invalide. */
export function validate<T>(schema: Schema<T>, value: unknown): T {
  return schema.parse(value, "");
}
