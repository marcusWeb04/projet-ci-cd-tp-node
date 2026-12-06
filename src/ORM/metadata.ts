
// metadata.ts — le "cerveau" de l'ORM.
// Les décorateurs ne font qu'enregistrer des infos ici ; tout le reste
// (query builder, repository, DDL) lit ces métadonnées.

export type ColumnType =
  | 'serial' | 'integer' | 'bigint' | 'numeric'
  | 'text' | 'varchar' | 'boolean'
  | 'timestamptz' | 'date' | 'uuid' | 'jsonb';

export interface ColumnMetadata {
  propertyName: string;   // createdAt  (côté TypeScript)
  columnName: string;     // created_at (côté SQL)
  type: ColumnType;
  primary: boolean;
  nullable: boolean;
  unique: boolean;
  default?: string;       // expression SQL brute, ex: "now()" ou "'user'"
  select: boolean;        // false = exclu des SELECT par défaut (ex: mot de passe)
}

export interface EntityMetadata<T = unknown> {
  target: EntityClass<T>;
  tableName: string;
  columns: ColumnMetadata[];
  primaryColumn: ColumnMetadata;
  
  findColumn(propertyName: string): ColumnMetadata;
}

export type EntityClass<T = unknown> = new () => T;

export class OrmError extends Error {
  override name = 'OrmError';
}

export function toSnakeCase(name: string): string {
  return name.replace(/([a-z0-9])([A-Z])/g, '$1_$2').toLowerCase();
}

class MetadataStorage {
  // Les décorateurs de propriété s'exécutent AVANT @Entity :
  // on stocke donc les colonnes par prototype en attendant la classe.
  private readonly columnsByPrototype = new WeakMap<object, ColumnMetadata[]>();
  private readonly entities = new Map<Function, EntityMetadata<any>>();

  
  addColumn(metadata: DecoratorMetadataObject, column: ColumnMetadata): void {
    const list = this.columnsByPrototype.get(metadata) ?? [];
    list.push(column);
    this.columnsByPrototype.set(metadata, list);
  }

  
  addEntity(target: EntityClass, tableName: string, metadata: DecoratorMetadataObject ): void {
    
    const chain: object[] = [];
    for (let p = metadata as object; p && p !== Object.prototype; p = Object.getPrototypeOf(p)) {
      chain.unshift(p);
    }
    const columns = chain.flatMap((p) => this.columnsByPrototype.get(p) ?? []);

    const primaries = columns.filter((c) => c.primary);
    if (primaries.length !== 1) {
      throw new OrmError(`@Entity ${target.name} : exactement 1 colonne primaire attendue, ${primaries.length} trouvée(s)`);
    }

    const byProperty = new Map(columns.map((c) => [c.propertyName, c]));
    this.entities.set(target, {
      target,
      tableName,
      columns,
      primaryColumn: primaries[0]!,
      findColumn(propertyName) {
        const column = byProperty.get(propertyName);
        if (!column) throw new OrmError(`Propriété inconnue "${propertyName}" sur ${target.name}`);
        return column;
      },
    });
  }

  get<T>(target: EntityClass<T>): EntityMetadata<T> {
    const metadata = this.entities.get(target);
    if (!metadata) throw new OrmError(`${target.name} n'est pas une entité (oubli de @Entity ?)`);
    return metadata as EntityMetadata<T>;
  }
}

export const metadataStorage = new MetadataStorage();
