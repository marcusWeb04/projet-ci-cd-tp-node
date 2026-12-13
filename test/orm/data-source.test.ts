// data-source.test.ts — vérifie que DataSource branche le Repository et le QueryBuilder
// sur la bonne connexion, sans jamais exposer le SQL brut. Lancer avec : npm test
// Pas de vraie base : vi.mock remplace PostgresDriver par un faux qui note chaque appel.
import { beforeEach, describe, expect, it, vi } from "vitest";
import { DataSource, defineEntity, PrimaryGeneratedColumn } from "../../packages/framework/src/index.ts";
import { Scope } from "../../packages/framework/src/orm/index.ts";

const fake = vi.hoisted(() => {
  // Toutes les requêtes reçues, avec la connexion qui les a exécutées
  const calls: { via: "pool" | "tx"; sql: string; params: unknown[] | undefined }[] = [];
  const driver = {
    config: undefined as unknown,
    query: vi.fn(async (sql: string, params?: unknown[]) => {
      calls.push({ via: "pool", sql, params });
      return [{ id: 1 }];
    }),
    // Le vrai driver ferait BEGIN / COMMIT autour ; ici on vérifie seulement la connexion utilisée
    transaction: vi.fn(async (fn: (tx: unknown) => Promise<unknown>) =>
      fn({
        query: async (sql: string, params?: unknown[]) => {
          calls.push({ via: "tx", sql, params });
          return [{ id: 2 }];
        },
      }),
    ),
    close: vi.fn(async () => {}),
  };
  return { calls, driver };
});

vi.mock("../../packages/framework/src/orm/postgres.driver.ts", () => ({
  PostgresDriver: function (config: unknown) {
    fake.driver.config = config;
    return fake.driver;
  },
}));

class Traveler {
  _id?: number;
}
defineEntity(Traveler, "travelers", { _id: PrimaryGeneratedColumn() });

beforeEach(() => {
  vi.clearAllMocks();
  fake.calls.length = 0;
});

describe("DataSource", () => {
  it("crée le driver avec la chaîne de connexion reçue", () => {
    new DataSource({ connectionString: "postgres://test" });

    expect(fake.driver.config).toEqual({ connectionString: "postgres://test" });
  });

  it("getRepository renvoie un Repository branché sur la connexion", async () => {
    const db = new DataSource({ connectionString: "postgres://test" });

    const user = await db.getRepository(Traveler).findOne(1);

    expect(user).toEqual(Object.assign(new Traveler(), { _id: 1 }));
    expect(fake.calls).toEqual([
      { via: "pool", sql: 'SELECT "id" FROM "travelers" WHERE "id" = $1 LIMIT $2', params: [1, 1] },
    ]);
  });

  it("table renvoie un QueryBuilder branché sur la connexion", async () => {
    const db = new DataSource({ connectionString: "postgres://test" });

    const rows = await db.table("journeys").where("user_id", "=", 5).execute();

    expect(rows).toEqual([{ id: 1 }]);
    expect(fake.calls).toEqual([
      { via: "pool", sql: 'SELECT * FROM "journeys" WHERE "user_id" = $1', params: [5] },
    ]);
  });

  it("transaction : tout passe par la connexion de la transaction, et renvoie le résultat", async () => {
    const db = new DataSource({ connectionString: "postgres://test" });

    const result = await db.transaction(async (tx) => {
      expect(tx).toBeInstanceOf(Scope);
      await tx.table("journeys").delete().where("id", "=", 3).execute();
      return tx.getRepository(Traveler).findOne(2);
    });

    expect(result).toEqual(Object.assign(new Traveler(), { _id: 2 }));
    expect(fake.calls.map((c) => c.via)).toEqual(["tx", "tx"]);
    expect(fake.driver.query).not.toHaveBeenCalled();
  });

  it("close ferme le driver", async () => {
    await new DataSource({ connectionString: "postgres://test" }).close();

    expect(fake.driver.close).toHaveBeenCalledOnce();
  });

  it("n'expose ni le driver ni de méthode query (pas de SQL brut)", async () => {
    const db = new DataSource({ connectionString: "postgres://test" });

    expect("query" in db).toBe(false);
    expect(Object.keys(db)).toEqual([]);
    await db.transaction(async (tx) => {
      expect("query" in tx).toBe(false);
      expect(Object.keys(tx)).toEqual([]);
    });
  });
});
