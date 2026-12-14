// postgres.driver.ts — réalise le contrat Driver (driver.ts) avec la librairie pg.
// C'est le seul fichier de l'ORM qui parle directement à PostgreSQL.
import pg from "pg";
import type { Driver, Queryable, Row } from "./driver.ts";

pg.types.setTypeParser(20, (value: string) => Number.parseInt(value, 10));

export class PostgresDriver implements Driver {
  // Un pool garde plusieurs connexions ouvertes et les prête à chaque requête,
  // au lieu d'en ouvrir une nouvelle à chaque fois (coûteux).
  private readonly pool: pg.Pool;

  // config : { connectionString: "postgres://..." }, fournie par le module de configuration
  constructor(config: pg.PoolConfig) {
    this.pool = new pg.Pool(config);
  }

  // Exécute une requête paramétrée : pg remplace $1, $2... par params, de façon sûre.
  // On ne renvoie que les lignes : [{ id: 1, email: "a@b.fr" }, ...]
  async query(sql: string, params: unknown[] = []): Promise<Row[]> {
    const result = await this.pool.query(sql, params);
    return result.rows;
  }

  // Exécute fn dans une transaction : tout réussit (COMMIT) ou tout est annulé (ROLLBACK).
  //   await driver.transaction(async (tx) => {
  //     await new QueryBuilder(tx, "users").insert({ ... }).execute();
  //     await new QueryBuilder(tx, "journeys").insert({ ... }).execute();
  //   });
  async transaction<T>(fn: (tx: Queryable) => Promise<T>): Promise<T> {
    // Une transaction = UNE connexion réservée (le pool en prendrait une différente à chaque query)
    const client = await this.pool.connect();
    // tx : un Queryable qui passe toujours par cette connexion réservée
    const tx: Queryable = {
      query: async (sql, params = []) => (await client.query(sql, params)).rows,
    };

    try {
      await client.query("BEGIN");
      const result = await fn(tx);
      await client.query("COMMIT");
      return result;
    } catch (err) {
      // Une requête a échoué : on annule tout ce qui a été fait, puis on relance l'erreur
      await client.query("ROLLBACK");
      throw err;
    } finally {
      // Dans tous les cas, on rend la connexion au pool (sinon il finit par s'épuiser)
      client.release();
    }
  }
  // Ferme toutes les connexions du pool (arrêt propre de l'application)
  async close(): Promise<void> {
    await this.pool.end();
  }
}
