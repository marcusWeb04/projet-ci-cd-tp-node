// decorators.ts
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
    const propertyName = String(context.name);
    const columnName = options.name ?? toSnakeCase(propertyName.replace(/^_/, ""));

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

// @PrimaryGeneratedColumn() -> raccourci pour un id SERIAL
export function PrimaryGeneratedColumn() {
  return function (_value: undefined, context: ClassFieldDecoratorContext): void {
    const propertyName = String(context.name);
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
