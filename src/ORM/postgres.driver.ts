import pg from "pg";
import type { Driver, Queryable, Row } from "./driver.ts";

export class PostgresDriver implements Driver {
  private readonly pool: pg.Pool;

  constructor(config: pg.PoolConfig) {
    this.pool = new pg.Pool(config);
  }

  async query(sql: string, params: unknown[] = []): Promise<Row[]> {
    const result = await this.pool.query(sql, params);
    return result.rows;
  }

  async transaction<T>(fn: (tx: Queryable) => Promise<T>): Promise<T> {
    // Une transaction = UNE connexion réservée (le pool en prendrait une différente à chaque query)
    const client = await this.pool.connect();
    const tx: Queryable = {
      query: async (sql, params = []) => (await client.query(sql, params)).rows,
    };

    try {
      await client.query("BEGIN");
      const result = await fn(tx);
      await client.query("COMMIT");
      return result;
    } catch (err) {
      await client.query("ROLLBACK");
      throw err;
    } finally {
      client.release();
    }
  }
  async close(): Promise<void> {
    await this.pool.end();
  }
}
