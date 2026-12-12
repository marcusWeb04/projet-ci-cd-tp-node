// vitest.config.ts — la couverture est BLOQUANTE (sujet § 2.10) :
// `npm test` échoue si une seule ligne, branche ou fonction du framework n'est pas testée.
import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    coverage: {
      enabled: true,
      provider: "v8",
      // ce qu'on mesure : le code du framework, pas les tests eux-mêmes
      include: ["src/ORM/**/*.ts"],
      exclude: ["src/ORM/**/*.test.ts"],
      thresholds: {
        lines: 100,
        branches: 100,
        functions: 100,
        statements: 100,
      },
    },
  },
});
