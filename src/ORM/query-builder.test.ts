// query-builder.test.ts — tests du QueryBuilder. Lancer avec : npm test
// Deux formes de tests :
//   - "construit ..." : on vérifie le SQL produit ET les valeurs liées (params) ;
//   - "refuse ..."    : on vérifie qu'une entrée dangereuse ou absurde lève la bonne erreur.
// `as Operator` / `as Direction` simulent une valeur venue d'une requête HTTP,
// que TypeScript ne peut pas contrôler à la compilation.
import { describe, expect, it } from "vitest";
import { QueryBuilder } from "./query-builder.ts";
import type { Operator, Direction } from "./query-builder.ts";

// Faux driver : toSQL() n'a pas besoin de vraie base de données
const fakeDb = { query: async () => [] };

describe("QueryBuilder", () => {
  it("construit un SELECT avec des conditions paramétrées", () => {
    const qb = new QueryBuilder(fakeDb, "users")
      .where("age", ">", 18)
      .where("email", "=", "a@b.fr");

    const { sql, params } = qb.toSQL();

    expect(sql).toBe('SELECT * FROM "users" WHERE "age" > $1 AND "email" = $2');
    expect(params).toEqual([18, "a@b.fr"]);
  });

  it("refuse un opérateur hors de la liste ('> 0 OR 1=1 --')", () => {
    expect(() =>
      new QueryBuilder(fakeDb, "users").where("age", "> 0 OR 1=1 --" as Operator, 18),
    ).toThrow("Not permitted ");
  });

  it("refuse un nom de colonne invalide ('id; DROP TABLE users')", () => {
    expect(() => new QueryBuilder(fakeDb, "users").select("id; DROP TABLE users").toSQL()).toThrow(
      "Invalid Name",
    );
  });

  it("construit un WHERE avec IS NULL sans paramètre", () => {
    const qb = new QueryBuilder(fakeDb, "comments")
      .whereNull("deleted_at")
      .where("journey_id", "=", 3);
    const { sql, params } = qb.toSQL();

    expect(sql).toBe('SELECT * FROM "comments" WHERE "deleted_at" IS NULL AND "journey_id" = $1');
    expect(params).toEqual([3]);
  });

  it("whereAny relie les colonnes par OR, entre parenthèses, avec un seul paramètre", () => {
    const qb = new QueryBuilder(fakeDb, "journeys")
      .whereAny(["title", "summary"], "ILIKE", "%japon%")
      .where("visibility", "=", "public");
    const { sql, params } = qb.toSQL();

    expect(sql).toBe(
      'SELECT * FROM "journeys" WHERE "visibility" = $1 AND ("title" ILIKE $2 OR "summary" ILIKE $2)',
    );
    expect(params).toEqual(["public", "%japon%"]);
  });

  it("whereAny refuse une liste de colonnes vide", () => {
    expect(() => new QueryBuilder(fakeDb, "journeys").whereAny([], "=", 1)).toThrow(
      "Columns is empty",
    );
  });

  it("construit un INNER JOIN et un LEFT JOIN sur des colonnes qualifiées", () => {
    const qb = new QueryBuilder(fakeDb, "users")
      .select("users.email", "journeys.title")
      .join("journeys", "journeys.author_id", "users.id")
      .leftJoin("comments", "comments.journey_id", "journeys.id");
    const { sql, params } = qb.toSQL();

    expect(sql).toBe(
      'SELECT "users"."email", "journeys"."title" FROM "users" INNER JOIN "journeys" ON "journeys"."author_id" = "users"."id" LEFT JOIN "comments" ON "comments"."journey_id" = "journeys"."id"',
    );
    expect(params).toEqual([]);
  });

  it("construit un COUNT et un MAX avec GROUP BY", () => {
    const qb = new QueryBuilder(fakeDb, "steps")
      .select("journey_id")
      .count()
      .max("position", "last")
      .groupBy("journey_id");
    const { sql, params } = qb.toSQL();

    expect(sql).toBe(
      'SELECT "journey_id", COUNT(*) as "count", MAX("position") as "last" FROM "steps" GROUP BY "journey_id"',
    );
    expect(params).toEqual([]);
  });
  it("construit SUM, AVG et MIN avec leurs alias par défaut", () => {
    const qb = new QueryBuilder(fakeDb, "journeys").sum("views").avg("views").min("created_at");
    const { sql, params } = qb.toSQL();

    expect(sql).toBe(
      'SELECT SUM("views") as "sum", AVG("views") as "avg", MIN("created_at") as "min" FROM "journeys"',
    );
    expect(params).toEqual([]);
  });

  it("construit un RIGHT JOIN et un FULL JOIN", () => {
    const qb = new QueryBuilder(fakeDb, "users")
      .rightJoin("journeys", "journeys.author_id", "users.id")
      .fullJoin("comments", "comments.author_id", "users.id");
    const { sql, params } = qb.toSQL();

    expect(sql).toBe(
      'SELECT * FROM "users" RIGHT JOIN "journeys" ON "journeys"."author_id" = "users"."id" FULL JOIN "comments" ON "comments"."author_id" = "users"."id"',
    );
    expect(params).toEqual([]);
  });

  it("construit ORDER BY, LIMIT et OFFSET avec des paramètres liés", () => {
    const qb = new QueryBuilder(fakeDb, "journeys")
      .orderBy("created_at", "desc")
      .limit(10)
      .offset(20);
    const { sql, params } = qb.toSQL();

    expect(sql).toBe('SELECT * FROM "journeys" ORDER BY "created_at" desc LIMIT $1 OFFSET $2');
    expect(params).toEqual([10, 20]);
  });
  it("construit un INSERT paramétré avec RETURNING *", () => {
    const qb = new QueryBuilder(fakeDb, "users").insert({
      email: "a@b.fr",
      role: "user",
    });
    const { sql, params } = qb.toSQL();

    expect(sql).toBe('INSERT INTO "users" ("email", "role") VALUES ($1, $2) RETURNING *');
    expect(params).toEqual(["a@b.fr", "user"]);
  });

  it("construit un UPDATE dont le WHERE continue la numérotation du SET", () => {
    const qb = new QueryBuilder(fakeDb, "users")
      .update({ display_name: "Voyageur" })
      .where("id", "=", 7);
    const { sql, params } = qb.toSQL();

    expect(sql).toBe('UPDATE "users" SET "display_name" = $1 WHERE "id" = $2 RETURNING *');
    expect(params).toEqual(["Voyageur", 7]);
  });

  it("construit un DELETE paramétré avec RETURNING *", () => {
    const qb = new QueryBuilder(fakeDb, "users").where("id", "=", 7).delete();
    const { sql, params } = qb.toSQL();

    expect(sql).toBe('DELETE FROM "users" WHERE "id" = $1 RETURNING *');
    expect(params).toEqual([7]);
  });

  // ---------------------------------------------------------------------------
  // Refus : chaque garde-fou du builder doit lever son erreur
  // ---------------------------------------------------------------------------
  it("refuse une direction de tri hors liste", () => {
    expect(() =>
      new QueryBuilder(fakeDb, "users").orderBy("id", "desc; DROP" as Direction),
    ).toThrow("Not permitted");
  });
  it("refuse un opérateur hors liste dans whereAny", () => {
    expect(() =>
      new QueryBuilder(fakeDb, "journeys").whereAny(["title"], "> 0 OR 1=1 --" as Operator, "x"),
    ).toThrow("Not permitted");
  });
  it("refuse une limite négative et un décalage non entier", () => {
    expect(() => new QueryBuilder(fakeDb, "users").limit(-1)).toThrow("Invalid limit : n < 0: ");
    expect(() => new QueryBuilder(fakeDb, "users").offset(1.5)).toThrow("Invalid offset : n < 0: ");
  });
  it("refuse un insert et un update sans aucune colonne", () => {
    expect(() => new QueryBuilder(fakeDb, "users").insert({})).toThrow(
      "insert() needs at least one column",
    );
    expect(() => new QueryBuilder(fakeDb, "users").update({})).toThrow(
      "update() needs at least one column",
    );
  });
  it("refuse un update sans where", () => {
    expect(() => new QueryBuilder(fakeDb, "users").update({ role: "admin" }).toSQL()).toThrow(
      "update() without where() is not allowed: it would modify every row",
    );
  });
  it("refuse un delete sans where", () => {
    expect(() => new QueryBuilder(fakeDb, "users").delete().toSQL()).toThrow(
      "delete() without where() is not allowed: it would delete every row",
    );
  });
});
