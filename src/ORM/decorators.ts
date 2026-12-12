// decorators.ts — les "étiquettes" qu'on pose sur une classe pour en faire une entité :
//   @Entity("users")
//   class User {
//     @PrimaryGeneratedColumn() _id?: number;
//     @Column({ type: "text", unique: true }) _email?: string;
//   }
// Ils ne font rien d'autre qu'enregistrer des informations dans metadataStorage (metadata.ts).
//
// Décorateurs STANDARD (TC39) : signature (value, context), pas de prototype.
// context.metadata = objet partagé par tous les décorateurs d'une même classe.
import { metadataStorage, toSnakeCase, type ColumnType, type EntityClass } from "./metadata.ts";

// Options que l'utilisateur peut passer à @Column({ ... })
type ColumnOptions = {
  type: ColumnType;
  name?: string; // nom en base, sinon déduit du nom de propriété
  nullable?: boolean; // défaut : false
  unique?: boolean; // défaut : false
  default?: string; // expression SQL brute
  select?: boolean; // défaut : true
};

// @Entity('books') -> posé sur la classe, exécuté APRÈS tous les @Column
export function Entity(tableName: string) {
  return function (target: EntityClass, context: ClassDecoratorContext): void {
    metadataStorage.addEntity(target, tableName, context.metadata);
  };
}

// @Column({ type: 'text' }) -> posé sur un champ
export function Column(options: ColumnOptions) {
  return function (_value: undefined, context: ClassFieldDecoratorContext): void {
    // Nom du champ côté TypeScript, ex. "_createdAt"
    const propertyName = String(context.name);
    // Nom côté SQL : celui donné en option, sinon déduit ("_createdAt" -> "created_at")
    const columnName = options.name ?? toSnakeCase(propertyName.replace(/^_/, ""));

    // Les options absentes prennent leur valeur par défaut (??)
    metadataStorage.addColumn(context.metadata, {
      propertyName: propertyName,
      columnName: columnName,
      type: options.type,
      primary: false,
      nullable: options.nullable ?? false,
      unique: options.unique ?? false,
      default: options.default,
      select: options.select ?? true,
    });
  };
}

// @PrimaryGeneratedColumn() -> raccourci pour un id SERIAL (entier auto-incrémenté par la base)
export function PrimaryGeneratedColumn() {
  return function (_value: undefined, context: ClassFieldDecoratorContext): void {
    const propertyName = String(context.name);
    // "_id" -> "id"
    const columnName = toSnakeCase(propertyName.replace(/^_/, ""));

    metadataStorage.addColumn(context.metadata, {
      propertyName: propertyName,
      columnName: columnName,
      type: "serial",
      primary: true,
      nullable: false,
      unique: true,
      select: true,
    });
  };
}
