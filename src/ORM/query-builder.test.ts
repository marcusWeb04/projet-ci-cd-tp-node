// query-builder.test.ts — lancer avec : npx vitest run
import { describe, expect, it } from "vitest";
import { QueryBuilder } from "./query-builder.ts";

// Faux driver : toSQL() n'a pas besoin de vraie base de données
const fakeDb = { query: async () => [] };

describe("QueryBuilder", () => {
  // MODÈLE : 1. préparer  2. exécuter  3. vérifier
  it("construit un SELECT avec des conditions paramétrées", () => {
    const qb = new QueryBuilder(fakeDb, "users")
      .where("age", ">", 18)
      .where("email", "=", "a@b.fr");

    const { sql, params } = qb.toSQL();

    expect(sql).toBe('SELECT * FROM "users" WHERE "age" > $1 AND "email" = $2');
    expect(params).toEqual([18, "a@b.fr"]);
  });

  // Indice : expect(() => ...).toThrow() ; `as any` simule un opérateur venu d'HTTP
  it.todo("refuse un opérateur hors de la liste ('> 0 OR 1=1 --')");
  // Attention : select range seulement le nom, c'est toSQL() qui appelle identifier()
  it.todo("refuse un nom de colonne invalide ('id; DROP TABLE users')");
});
