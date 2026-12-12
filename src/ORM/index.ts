// index.ts — l'API publique de l'ORM : tout ce qu'une application a le droit d'importer.
//   import { QueryBuilder, Repository, defineEntity, Column } from "<chemin vers l'ORM>";
//
// Volontairement absents :
//   - PostgresDriver : son query(sql) accepte du SQL brut ; l'exposer permettrait de
//     contourner le QueryBuilder et ses protections. La connexion sera fournie par data-source.ts ;
//   - metadataStorage : registre interne, rempli uniquement par defineEntity() ;
//   - toEntity / toRow : utilisés en interne par le Repository.

// Construire et exécuter des requêtes SQL sûres
export { QueryBuilder } from "./query-builder.ts";
export type { Direction, Operator, Query } from "./query-builder.ts";

// Déclarer des entités
export { Column, defineEntity, PrimaryGeneratedColumn } from "./entity.ts";
export type { ColumnDefinition } from "./entity.ts";

// Lire et écrire des entités
export { Repository } from "./repository.ts";

// Erreurs et types partagés
export { OrmError } from "./metadata.ts";
export type { ColumnType, EntityClass } from "./metadata.ts";
export type { Queryable, Row } from "./driver.ts";
