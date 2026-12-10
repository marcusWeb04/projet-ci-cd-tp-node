// repository.ts — la couche ORM : traduit entre lignes SQL et objets d'entité,
// puis s'appuie sur le QueryBuilder pour parler à la base.
import type { Queryable, Row } from "./driver.ts";
import { metadataStorage, OrmError, type EntityClass, type EntityMetadata } from "./metadata.ts";
import { QueryBuilder } from "./query-builder.ts";

// Ligne SQL -> instance d'entité
// { id: 1, created_at: "2026-12-06" }  ->  User { _id: 1, _createdAt: "2026-12-06" }
export function toEntity<T>(meta: EntityMetadata<T>, row: Row): T {
  const entity = new meta.target();

  for (const column of meta.columns) {
    if (column.columnName in row) {
      (entity as Row)[column.propertyName] = row[column.columnName];
    }
  }

  return entity;
}

// Instance d'entité -> ligne SQL (avant un INSERT / UPDATE)
// User { _id: undefined, _email: "a@b.fr" }  ->  { email: "a@b.fr" }
export function toRow<T>(meta: EntityMetadata<T>, entity: T): Row {
  const row: Row = {};

  for (const column of meta.columns) {
    const value = (entity as Row)[column.propertyName];
    if (value !== undefined) {
      row[column.columnName] = value;
    }
  }

  return row;
}

// Le guichet d'UNE entité : new Repository(db, User)
export class Repository<T> {
  private readonly db: Queryable;
  private readonly meta: EntityMetadata<T>;

  // MODÈLE : on range la connexion et on va chercher le dictionnaire de l'entité
  constructor(db: Queryable, entityClass: EntityClass<T>) {
    this.db = db;
    this.meta = metadataStorage.get(entityClass);
  }

  // MODÈLE : un QueryBuilder neuf, déjà branché sur la bonne table
  private query(): QueryBuilder {
    return new QueryBuilder(this.db, this.meta.tableName);
  }

  // find() -> SELECT * FROM "users" -> User[]
  async find(): Promise<T[]> {
    return this.query().executeAs((row) => toEntity(this.meta, row));
  }

  // findOne(5) -> SELECT * FROM "users" WHERE "id" = $1 LIMIT $2 -> User ou null
  async findOne(id: unknown): Promise<T | null> {
    const rows = await this.query()
      .where(this.meta.primaryColumn.columnName, "=", id)
      .limit(1)
      .execute();
    const row = rows[0];
    if (row === undefined) {
      return null;
    }
    return toEntity(this.meta, row);
  }

  // delete(5) -> DELETE FROM "users" WHERE "id" = $1 RETURNING * -> true si une ligne a été supprimée
  async delete(id: unknown): Promise<boolean> {
    const rows = await this.query()
      .where(this.meta.primaryColumn.columnName, "=", id)
      .delete()
      .execute();
    if (rows.length) {
      return true;
    }
    return false;
  }

  // save(user) : pas d'id -> INSERT ; un id -> UPDATE. Renvoie l'entité telle qu'elle est en base.
  async save(entity: T): Promise<T> {
    const data = toRow(this.meta, entity);
    const pk = this.meta.primaryColumn.columnName;
    const id = data[pk];
    let rows;
    if (id === undefined) {
      rows = await this.query().insert(data).execute();
    } else {
      rows = await this.query().update(data).where(pk, "=", id).execute();
    }
    let row = rows[0];
    if (row === undefined) {
      throw new OrmError("row is empty");
    }

    return toEntity(this.meta, row);
  }
}
