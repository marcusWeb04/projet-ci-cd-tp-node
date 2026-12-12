// entity.ts — déclarer une entité : dire à l'ORM dans quelle table ranger une classe,
// et quelles propriétés correspondent à quelles colonnes.
//
//   class User {
//     _id?: number;
//     _email?: string;
//   }
//   defineEntity(User, "users", {
//     _id: PrimaryGeneratedColumn(),
//     _email: Column({ type: "text", unique: true }),
//   });
//
// Pourquoi pas des décorateurs (@Entity, @Column) ? Les outils imposés par le sujet
// (rolldown pour le build, vitest pour les tests) ne savent pas compiler la syntaxe `@`
// des décorateurs standard : l'application planterait en production. De simples appels
// de fonctions marchent partout.
import {
  metadataStorage,
  toSnakeCase,
  type ColumnMetadata,
  type ColumnType,
  type EntityClass,
} from "./metadata.ts";

// Options que l'utilisateur peut passer à Column({ ... })
type ColumnOptions = {
  type: ColumnType;
  name?: string; // nom en base, sinon déduit du nom de propriété
  nullable?: boolean; // défaut : false
  unique?: boolean; // défaut : false
  default?: string; // expression SQL brute
  select?: boolean; // défaut : true
};

// Description d'une colonne en attente de son nom de propriété :
// Column() ne connaît pas encore "_email", c'est defineEntity() qui le lui donne.
export type ColumnDefinition = (propertyName: string) => ColumnMetadata;

// "_createdAt" -> "created_at" : on retire le _ des champs privés, puis snake_case
function defaultColumnName(propertyName: string): string {
  return toSnakeCase(propertyName.replace(/^_/, ""));
}

// Column({ type: "text" }) -> une colonne ordinaire ; les options absentes prennent leur valeur par défaut
export function Column(options: ColumnOptions): ColumnDefinition {
  return (propertyName) => ({
    propertyName,
    columnName: options.name ?? defaultColumnName(propertyName),
    type: options.type,
    primary: false,
    nullable: options.nullable ?? false,
    unique: options.unique ?? false,
    default: options.default,
    select: options.select ?? true,
  });
}

// PrimaryGeneratedColumn() -> la clé primaire : un entier SERIAL, auto-incrémenté par la base
export function PrimaryGeneratedColumn(): ColumnDefinition {
  return (propertyName) => ({
    propertyName,
    columnName: defaultColumnName(propertyName),
    type: "serial",
    primary: true,
    nullable: false,
    unique: true,
    select: true,
  });
}

// Enregistre la classe dans metadataStorage, où le Repository ira la chercher.
// Les colonnes sont gardées dans l'ordre où elles sont écrites.
export function defineEntity(
  target: EntityClass,
  tableName: string,
  columns: Record<string, ColumnDefinition>,
): void {
  const list = Object.entries(columns).map(([propertyName, define]) => define(propertyName));
  metadataStorage.addEntity(target, tableName, list);
}
