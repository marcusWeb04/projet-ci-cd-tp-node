// data-source.ts — le point d'entrée de l'application vers la base.
//
//   const db = new DataSource({ connectionString: config.databaseUrl }); // fournie par le module de configuration
//   const users = db.getRepository(User);
//   const rows = await db.table("journeys").where("user_id", "=", 5).execute();
//   await db.transaction(async (tx) => {
//     await tx.getRepository(User).save(user);
//     await tx.table("journeys").insert({ ... }).execute();
//   });
//   await db.close(); // à l'arrêt de l'application
//
// La connexion (et sa méthode query(sql) qui accepte du SQL brut) reste cachée dans un
// champ privé `#` : l'application ne peut passer que par le QueryBuilder et le Repository.
import type { Queryable } from "./driver.ts";
import type { EntityClass } from "./metadata.ts";
import { PostgresDriver } from "./postgres.driver.ts";
import { QueryBuilder } from "./query-builder.ts";
import { Repository } from "./repository.ts";

// Ce qu'on peut faire avec une connexion, normale ou en transaction : jamais de SQL brut
export class Scope {
  // `#` = champ privé JavaScript : invisible de l'extérieur, même à l'exécution
  readonly #db: Queryable;

  constructor(db: Queryable) {
    this.#db = db;
  }

  // Un Repository branché sur cette connexion
  getRepository<T>(entityClass: EntityClass<T>): Repository<T> {
    return new Repository(this.#db, entityClass);
  }

  // Un QueryBuilder neuf sur une table, branché sur cette connexion
  table(tableName: string): QueryBuilder {
    return new QueryBuilder(this.#db, tableName);
  }
}

export class DataSource extends Scope {
  readonly #driver: PostgresDriver;

  // La chaîne de connexion est REÇUE : seul le module de configuration lit les variables d'environnement
  constructor(options: { connectionString: string }) {
    const driver = new PostgresDriver({ connectionString: options.connectionString });
    super(driver);
    this.#driver = driver;
  }

  // Tout ce que fait `work` passe par la même connexion : tout est validé (COMMIT) ou tout est annulé (ROLLBACK)
  transaction<R>(work: (tx: Scope) => Promise<R>): Promise<R> {
    return this.#driver.transaction((tx) => work(new Scope(tx)));
  }

  // Ferme toutes les connexions (arrêt propre de l'application)
  close(): Promise<void> {
    return this.#driver.close();
  }
}
