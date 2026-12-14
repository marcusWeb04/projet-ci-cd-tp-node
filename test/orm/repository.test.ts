// repository.test.ts — vérifie la traduction ligne SQL <-> entité, et les requêtes
// envoyées par le Repository. Lancer avec : npm test
// Pas de vraie base : un faux driver renvoie des lignes choisies et retient chaque requête reçue.
import { describe, expect, it } from "vitest";
import type { Row } from "../../packages/framework/src/orm/driver.ts";
import { Column, defineEntity, PrimaryGeneratedColumn } from "../../packages/framework/src/orm/entity.ts";
import { metadataStorage, OrmError } from "../../packages/framework/src/orm/metadata.ts";
import { Repository, toEntity, toRow } from "../../packages/framework/src/orm/repository.ts";

// Une entité de test, déclarée comme le ferait l'application
class Traveler {
  _id?: number;
  _email?: string;
  _displayName?: string;
  _password?: string;
}
defineEntity(Traveler, "travelers", {
  _id: PrimaryGeneratedColumn(),
  _email: Column({ type: "text" }),
  _displayName: Column({ type: "text" }),
  // select: false -> ne doit jamais sortir du Repository
  _password: Column({ type: "text", select: false }),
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

  it("ne recopie jamais une colonne select: false, même présente dans la ligne", () => {
    const entity = toEntity(meta, { id: 1, password: "hash" });

    expect(entity._password).toBeUndefined();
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

    // le mot de passe n'est même pas demandé à la base
    expect(db.calls).toEqual([
      { sql: 'SELECT "id", "email", "display_name" FROM "travelers"', params: [] },
    ]);
    expect(result).toEqual([
      traveler({ _id: 1, _email: "a@b.fr" }),
      traveler({ _id: 2, _email: "c@d.fr" }),
    ]);
  });

  it("findOne cherche par clé primaire et renvoie l'entité trouvée", async () => {
    const db = fakeDb([{ id: 5, email: "a@b.fr" }]);

    const result = await new Repository(db, Traveler).findOne(5);

    expect(db.calls).toEqual([
      {
        sql: 'SELECT "id", "email", "display_name" FROM "travelers" WHERE "id" = $1 LIMIT $2',
        params: [5, 1],
      },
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
        sql: 'UPDATE "travelers" SET "email" = $1 WHERE "id" = $2 RETURNING *',
        params: ["new@b.fr", 7],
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

  it("save rejects an entity that has an id but no updatable fields", async () => {
    const repository = new Repository(fakeDb([]), Traveler);
    await expect(repository.save(traveler({ _id: 5 }))).rejects.toThrow(
      "save() : aucune colonne à mettre à jour",
    );
  });

  it("save écrit le mot de passe mais ne le renvoie pas", async () => {
    // RETURNING * renvoie toute la ligne, mot de passe compris
    const db = fakeDb([{ id: 8, email: "a@b.fr", password: "hash" }]);

    const saved = await new Repository(db, Traveler).save(
      traveler({ _email: "a@b.fr", _password: "hash" }),
    );

    expect(db.calls[0]?.params).toEqual(["a@b.fr", "hash"]);
    expect(saved._password).toBeUndefined();
  });

  it("save d'une entité lue par findOne ne touche pas au mot de passe", async () => {
    // findOne ne lit pas le mot de passe : _password reste undefined, donc toRow l'omet du SET
    const db = fakeDb([{ id: 8, email: "new@b.fr" }]);

    await new Repository(db, Traveler).save(traveler({ _id: 8, _email: "new@b.fr" }));

    expect(db.calls[0]?.sql).toBe(
      'UPDATE "travelers" SET "email" = $1 WHERE "id" = $2 RETURNING *',
    );
  });
});
