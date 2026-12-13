// repository.ts — la couche ORM : traduit entre lignes SQL et objets d'entité,
// puis s'appuie sur le QueryBuilder pour parler à la base.
//
// Utilisation : const users = new Repository(db, User);
//               const user = await users.findOne(5);   // -> instance de User, ou null
import type { Queryable, Row } from "./driver.ts";
import { metadataStorage, OrmError, type EntityClass, type EntityMetadata } from "./metadata.ts";
import { QueryBuilder } from "./query-builder.ts";

// Ligne SQL -> instance d'entité
// { id: 1, created_at: "2026-12-06" }  ->  User { _id: 1, _createdAt: "2026-12-06" }
// Les colonnes marquées select: false (ex. le mot de passe) ne sont JAMAIS recopiées,
// même si la ligne les contient (cas du RETURNING * d'un INSERT / UPDATE).
export function toEntity<T>(meta: EntityMetadata<T>, row: Row): T {
  // Une instance vide de la classe (User, Journey...), à remplir colonne par colonne
  const entity = new meta.target();

  // Pour chaque colonne déclarée : nom SQL (row) -> nom TypeScript (entity).
  // Les colonnes absentes du résultat (ex. un SELECT partiel) sont ignorées.
  for (const column of meta.columns) {
    if (column.select && column.columnName in row) {
      (entity as Row)[column.propertyName] = row[column.columnName];
    }
  }

  return entity;
}

// Instance d'entité -> ligne SQL (avant un INSERT / UPDATE)
// User { _id: undefined, _email: "a@b.fr" }  ->  { email: "a@b.fr" }
export function toRow<T>(meta: EntityMetadata<T>, entity: T): Row {
  const row: Row = {};

  // Nom TypeScript (entity) -> nom SQL (row).
  // Les champs undefined sont omis : ainsi un id pas encore attribué n'est pas envoyé,
  // et la base le génère elle-même.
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
  // Le "dictionnaire" de l'entité, rempli par ses décorateurs : table, colonnes, clé primaire
  private readonly meta: EntityMetadata<T>;

  // On range la connexion et on va chercher le dictionnaire de l'entité
  constructor(db: Queryable, entityClass: EntityClass<T>) {
    this.db = db;
    this.meta = metadataStorage.get(entityClass);
  }

  // Un QueryBuilder neuf, déjà branché sur la bonne table (un par requête : ils ne se partagent pas)
  private query(): QueryBuilder {
    return new QueryBuilder(this.db, this.meta.tableName);
  }

  // Un SELECT limité aux colonnes lisibles : les colonnes select: false ne quittent jamais la base
  private select(): QueryBuilder {
    const columns = this.meta.columns.filter((c) => c.select).map((c) => c.columnName);
    return this.query().select(...columns);
  }

  // find() -> SELECT "id", "email", ... FROM "users" -> User[]
  async find(): Promise<T[]> {
    return this.select().executeAs((row) => toEntity(this.meta, row));
  }

  // findOne(5) -> SELECT "id", "email", ... FROM "users" WHERE "id" = $1 LIMIT $2 -> User ou null
  async findOne(id: unknown): Promise<T | null> {
    const rows = await this.select()
      .where(this.meta.primaryColumn.columnName, "=", id)
      .limit(1)
      .execute();
    // Aucune ligne : l'id n'existe pas en base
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
    // RETURNING * renvoie les lignes supprimées : aucune = l'id n'existait pas
    if (rows.length) {
      return true;
    }
    return false;
  }

  // save(user) : pas d'id -> INSERT ; un id -> UPDATE. Renvoie l'entité telle qu'elle est en base.
  async save(entity: T): Promise<T> {
    const data = toRow(this.meta, entity);
    const pk = this.meta.primaryColumn.columnName;
    // undefined si l'entité n'a jamais été enregistrée (toRow a omis le champ)
    const id = data[pk];
    let rows;
    if (id === undefined) {
      rows = await this.query().insert(data).execute();
    } else {
      rows = await this.query().update(data).where(pk, "=", id).execute();
    }
    // Grâce à RETURNING *, la base renvoie la ligne écrite (avec l'id généré pour un INSERT).
    // Aucune ligne : un UPDATE visait un id qui n'existe pas.
    let row = rows[0];
    if (row === undefined) {
      throw new OrmError("row is empty");
    }

    return toEntity(this.meta, row);
  }
}
