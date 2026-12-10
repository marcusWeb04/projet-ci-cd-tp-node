// query-builder.test.ts — lancer avec : npx vitest run
import { describe, expect, it } from "vitest";
import { QueryBuilder } from "./query-builder.ts";
import type { Operator } from "./query-builder.ts";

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

  // Indice : expect(() => ...).toThrow() ; `"..." as Operator` simule un opérateur venu d'HTTP (pas `as any` : type large interdit par le sujet)
  it("refuse un opérateur hors de la liste ('> 0 OR 1=1 --')", () => {
    expect(() =>
      new QueryBuilder(fakeDb, "users").where("age", "> 0 OR 1=1 --" as Operator, 18),
    ).toThrow("Not permitted ");
  });
  // Attention : select range seulement le nom, c'est toSQL() qui appelle identifier()

  it("refuse un nom de colonne invalide ('id; DROP TABLE users')", () => {
    expect(() => new QueryBuilder(fakeDb, "users").select("id; DROP TABLE users").toSQL()).toThrow(
      "Invalid Name",
    );
  });

  it("test", () => {
    const qb = new QueryBuilder(fakeDb, "comments")
      .whereNull("deleted_at")
      .where("journey_id", "=", 3);
    const { sql, params } = qb.toSQL();

    expect(sql).toBe('SELECT * FROM "comments" WHERE "deleted_at" IS NULL AND "journey_id" = $1');
    expect(params).toEqual([3]);
  });
});
