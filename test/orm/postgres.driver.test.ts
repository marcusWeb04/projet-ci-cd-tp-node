// postgres.driver.test.ts — vérifie que le driver parle correctement à la librairie pg.
// Lancer avec : npm test
// Pas de vraie base : vi.mock remplace le module "pg" par un faux Pool qui note
// chaque appel (requêtes, BEGIN / COMMIT / ROLLBACK, release, end).
import { beforeEach, describe, expect, it, vi } from "vitest";
import { PostgresDriver } from "../../packages/framework/src/orm/postgres.driver.ts";

// vi.hoisted : ces objets doivent exister AVANT le vi.mock ci-dessous,
// que vitest remonte tout en haut du fichier.
const fake = vi.hoisted(() => {
  // Tout ce qui passe par la connexion réservée d'une transaction, dans l'ordre
  const clientCalls: { sql: string; params: unknown[] }[] = [];
  const client = {
    query: vi.fn(async (sql: string, params: unknown[]) => {
      clientCalls.push({ sql, params });
      return { rows: [{ from: "client" }] };
    }),
    release: vi.fn(),
  };
  const pool = {
    config: undefined as unknown,
    query: vi.fn(async (_sql: string, _params: unknown[]) => ({ rows: [{ id: 1 }] })),
    connect: vi.fn(async () => client),
    end: vi.fn(async () => {}),
  };
  const setTypeParser = vi.fn();
  const typeParserRegistrations: { oid: number; parser: (value: string) => unknown }[] = [];
  return { client, clientCalls, pool, setTypeParser, typeParserRegistrations };
});

vi.mock("pg", () => ({
  default: {
    types: {
      setTypeParser: (oid: number, parser: (value: string) => unknown) => {
        fake.typeParserRegistrations.push({ oid, parser });
        fake.setTypeParser(oid, parser);
      },
    },
    // new pg.Pool(config) renvoie toujours le même faux pool, en retenant la config reçue
    Pool: function (config: unknown) {
      fake.pool.config = config;
      return fake.pool;
    },
  },
}));

// Chaque test repart de compteurs vides
beforeEach(() => {
  vi.clearAllMocks();
  fake.clientCalls.length = 0;
});

describe("PostgresDriver", () => {
  it("configures bigint values to be parsed as numbers", () => {
    const registration = fake.typeParserRegistrations.find(({ oid }) => oid === 20);
    expect(registration).toBeDefined();
    expect(registration?.parser("42")).toBe(42);
  });

  it("crée un pool avec la configuration reçue", () => {
    new PostgresDriver({ connectionString: "postgres://test" });

    expect(fake.pool.config).toEqual({ connectionString: "postgres://test" });
  });

  it("query envoie le SQL et les params au pool, et ne renvoie que les lignes", async () => {
    const driver = new PostgresDriver({});

    const rows = await driver.query('SELECT * FROM "users" WHERE "id" = $1', [1]);

    expect(fake.pool.query).toHaveBeenCalledWith('SELECT * FROM "users" WHERE "id" = $1', [1]);
    expect(rows).toEqual([{ id: 1 }]);
  });

  it("query sans params envoie un tableau vide", async () => {
    await new PostgresDriver({}).query("SELECT 1");

    expect(fake.pool.query).toHaveBeenCalledWith("SELECT 1", []);
  });

  it("transaction réussie : BEGIN, les requêtes, COMMIT, puis rend la connexion", async () => {
    const driver = new PostgresDriver({});

    const result = await driver.transaction(async (tx) => {
      await tx.query('INSERT INTO "users" ("email") VALUES ($1)', ["a@b.fr"]);
      return tx.query("SELECT 1");
    });

    expect(fake.clientCalls).toEqual([
      { sql: "BEGIN", params: undefined },
      { sql: 'INSERT INTO "users" ("email") VALUES ($1)', params: ["a@b.fr"] },
      { sql: "SELECT 1", params: [] },
      { sql: "COMMIT", params: undefined },
    ]);
    // tx.query ne renvoie que les lignes, comme driver.query
    expect(result).toEqual([{ from: "client" }]);
    expect(fake.client.release).toHaveBeenCalledOnce();
    // les requêtes de la transaction ne passent jamais par le pool partagé
    expect(fake.pool.query).not.toHaveBeenCalled();
  });

  it("transaction échouée : ROLLBACK, relance l'erreur, et rend quand même la connexion", async () => {
    const driver = new PostgresDriver({});

    await expect(
      driver.transaction(async (tx) => {
        await tx.query('INSERT INTO "users" ("email") VALUES ($1)', ["a@b.fr"]);
        throw new Error("boom");
      }),
    ).rejects.toThrow("boom");

    expect(fake.clientCalls.map((c) => c.sql)).toEqual([
      "BEGIN",
      'INSERT INTO "users" ("email") VALUES ($1)',
      "ROLLBACK",
    ]);
    expect(fake.client.release).toHaveBeenCalledOnce();
  });

  it("close ferme toutes les connexions du pool", async () => {
    await new PostgresDriver({}).close();

    expect(fake.pool.end).toHaveBeenCalledOnce();
  });
});
