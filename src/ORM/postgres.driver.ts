// postgres.driver.ts — réalise le contrat Driver avec la librairie pg.
import pg from 'pg';
import type { Driver, Queryable, Row } from './driver.ts';

export class PostgresDriver implements Driver {
  private readonly pool: pg.Pool;

  constructor(config: pg.PoolConfig) {
    
   this.pool = new pg.Pool(config)  
    
  };

  async query(sql: string, params: unknown[] = []): Promise<Row[]> {
    const result = await this.pool.query(sql,params);
    return result.rows;
  };

  async transaction<T>(fn: (tx: Queryable) => Promise<T>): Promise<T> {
    // Une transaction = UNE connexion réservée (le pool en prendrait une différente à chaque query)
    const client = await this.pool.connect();
    const tx: Queryable = {
      query: async (sql, params = []) => (await client.query(sql, params)).rows,
    };
    // todo(humain): try / catch / finally
    //  try     : begin, puis const result = await fn(tx), puis commit, puis return result
    //  catch   : rollback, puis relancer l'erreur (throw) pour que l'appelant la voie
    //  finally : rendre la connexion au pool
    // indice : chaque commande s'envoie avec await client.query('...').
    // pour rendre la connexion, cherche la méthode "release" du client.

     try{
        await client.query('BEGIN');
        const result = await fn(tx);
        await client.query('COMMIT');
        return result;
    }catch(err){
        await client.query('ROLLBACK');
        throw err;
    }finally{
      client.release()
    }
  };
  async close(): Promise<void> {
    await this.pool.end()
  };
}
