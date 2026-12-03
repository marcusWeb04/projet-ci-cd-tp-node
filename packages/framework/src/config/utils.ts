export function isPlainObject(value: unknown): value is Record<string, unknown> {
  if (typeof value !== "object" || value === null || Array.isArray(value)) return false;
  const proto = Object.getPrototypeOf(value);
  return proto === Object.prototype || proto === null;
}

// fusionne les deux configuration pour uniquement remplacer les valeurs saisies
export function deepMerge<T>(base: T, patch: unknown): T {
  if (!isPlainObject(patch)) return base;
  const result: Record<string, unknown> = { ...(base as Record<string, unknown>) };
  for (const [key, value] of Object.entries(patch)) {
    if (value === undefined) continue;
    result[key] = isPlainObject(value) && isPlainObject(result[key])
      ? deepMerge(result[key], value)
      : Array.isArray(value)
        ? [...value]
        : value;
  }
  return result as T;
}

// rend immutable les valeurs de la configuration
export function deepFreeze<T>(value: T): T {
  if (value !== null && typeof value === "object") {
    for (const property of Object.values(value as Record<string, unknown>)) deepFreeze(property);
    Object.freeze(value);
  }
  return value;
}
