import { DEFAULT_CONFIG } from "./default.ts";
import type { FrameworkConfig, PartialDeep } from "./types.ts";
import { validateConfig } from "./validate.ts";
import { deepFreeze, deepMerge } from "./utils.ts";

/**
 * L'utilisateur saisit ce qu'il veut personnaliser, sinon, la valeur par defaut est utilisée
 * Le résultat est validé une seule fois puis immutable
 */
export function defineConfig(overrides: PartialDeep<FrameworkConfig> = {}): FrameworkConfig {
  const config = deepMerge(DEFAULT_CONFIG, overrides);
  validateConfig(config);
  return deepFreeze(config);
}
