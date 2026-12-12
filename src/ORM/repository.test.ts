// repository.test.ts — vérifie la traduction ligne SQL <-> entité, et les requêtes
// envoyées par le Repository. Lancer avec : npm test
// Pas de vraie base : un faux driver renvoie des lignes choisies et retient chaque requête reçue.
import { describe, expect, it } from "vitest";
import type { Row } from "./driver.ts";
import { Column, defineEntity, PrimaryGeneratedColumn } from "./entity.ts";
import { metadataStorage, OrmError } from "./metadata.ts";
import { Repository, toEntity, toRow } from "./repository.ts";

// Une entité de test, déclarée comme le ferait l'application
class Traveler {
  _id?: number;
  _email?: string;
  _displayName?: string;
}
defineEntity(Traveler, "travelers", {
  _id: PrimaryGeneratedColumn(),
  _email: Column({ type: "text" }),
  _displayName: Column({ type: "text" }),
});
const meta = metadataStorage.get(Traveler);

// Construit une instance de Traveler à partir de valeurs, pour comparer facilement
function traveler(values: Partial<Traveler>): Traveler {
  return Object.assign(new Traveler(), values);
}

// Faux driver : renvoie `rows` à chaque requête et retient le SQL + les params reçus
function fakeDb(rows: Row[]) {
  const calls: { sql: string; params: unknown[] | undefined }[] = [];
  return {
    calls,
    query: async (sql: string, params?: unknown[]) => {
      calls.push({ sql, params });
      return rows;
    },
  };
}

describe("toEntity", () => {
  it("traduit les noms SQL en noms TypeScript et renvoie une instance de la classe", () => {
    const entity = toEntity(meta, { id: 1, email: "a@b.fr", display_name: "Voyageur" });

    expect(entity).toBeInstanceOf(Traveler);
    expect(entity).toEqual(traveler({ _id: 1, _email: "a@b.fr", _displayName: "Voyageur" }));
  });

  it("ignore les colonnes absentes de la ligne (SELECT partiel)", () => {
    const entity = toEntity(meta, { email: "a@b.fr" });

    expect(entity).toEqual(traveler({ _email: "a@b.fr" }));
    expect(entity._id).toBeUndefined();
  });
});

describe("toRow", () => {
  it("traduit les noms TypeScript en noms SQL", () => {
    const row = toRow(meta, traveler({ _id: 1, _email: "a@b.fr", _displayName: "Voyageur" }));

    expect(row).toEqual({ id: 1, email: "a@b.fr", display_name: "Voyageur" });
  });

  it("omet les champs undefined, pour laisser la base générer l'id", () => {
    const row = toRow(meta, traveler({ _email: "a@b.fr" }));

    expect(row).toEqual({ email: "a@b.fr" });
  });
});

describe("Repository", () => {
  it("find renvoie toutes les lignes de la table, converties en entités", async () => {
    const db = fakeDb([
      { id: 1, email: "a@b.fr" },
      { id: 2, email: "c@d.fr" },
    ]);

    const result = await new Repository(db, Traveler).find();

    expect(db.calls).toEqual([{ sql: 'SELECT * FROM "travelers"', params: [] }]);
    expect(result).toEqual([
      traveler({ _id: 1, _email: "a@b.fr" }),
      traveler({ _id: 2, _email: "c@d.fr" }),
    ]);
  });

  it("findOne cherche par clé primaire et renvoie l'entité trouvée", async () => {
    const db = fakeDb([{ id: 5, email: "a@b.fr" }]);

    const result = await new Repository(db, Traveler).findOne(5);

    expect(db.calls).toEqual([
      { sql: 'SELECT * FROM "travelers" WHERE "id" = $1 LIMIT $2', params: [5, 1] },
    ]);
    expect(result).toEqual(traveler({ _id: 5, _email: "a@b.fr" }));
  });

  it("findOne renvoie null quand l'id n'existe pas", async () => {
    const result = await new Repository(fakeDb([]), Traveler).findOne(99);

    expect(result).toBeNull();
  });

  it("delete supprime par clé primaire et renvoie true si une ligne a été supprimée", async () => {
    const db = fakeDb([{ id: 5 }]);

    const deleted = await new Repository(db, Traveler).delete(5);

    expect(db.calls).toEqual([
      { sql: 'DELETE FROM "travelers" WHERE "id" = $1 RETURNING *', params: [5] },
    ]);
    expect(deleted).toBe(true);
  });

  it("delete renvoie false quand l'id n'existe pas", async () => {
    const deleted = await new Repository(fakeDb([]), Traveler).delete(99);

    expect(deleted).toBe(false);
  });

  it("save fait un INSERT quand l'entité n'a pas d'id, et renvoie la ligne créée", async () => {
    const db = fakeDb([{ id: 7, email: "a@b.fr", display_name: "Voyageur" }]);

    const saved = await new Repository(db, Traveler).save(
      traveler({ _email: "a@b.fr", _displayName: "Voyageur" }),
    );

    expect(db.calls).toEqual([
      {
        sql: 'INSERT INTO "travelers" ("email", "display_name") VALUES ($1, $2) RETURNING *',
        params: ["a@b.fr", "Voyageur"],
      },
    ]);
    // l'id vient de la base, grâce à RETURNING *
    expect(saved).toEqual(traveler({ _id: 7, _email: "a@b.fr", _displayName: "Voyageur" }));
  });

  it("save fait un UPDATE quand l'entité a un id", async () => {
    const db = fakeDb([{ id: 7, email: "new@b.fr" }]);

    const saved = await new Repository(db, Traveler).save(traveler({ _id: 7, _email: "new@b.fr" }));

    expect(db.calls).toEqual([
      {
        sql: 'UPDATE "travelers" SET "id" = $1, "email" = $2 WHERE "id" = $3 RETURNING *',
        params: [7, "new@b.fr", 7],
      },
    ]);
    expect(saved).toEqual(traveler({ _id: 7, _email: "new@b.fr" }));
  });

  it("save lève une OrmError quand l'UPDATE ne trouve aucune ligne", async () => {
    const repository = new Repository(fakeDb([]), Traveler);

    await expect(repository.save(traveler({ _id: 99, _email: "a@b.fr" }))).rejects.toThrow(
      OrmError,
    );
  });
});
