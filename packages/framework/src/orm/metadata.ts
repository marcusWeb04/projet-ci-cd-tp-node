
// metadata.ts — le "cerveau" de l'ORM.
// defineEntity() (entity.ts) enregistre les infos ici ; le Repository les lit.

// Types SQL qu'une colonne peut avoir (Column({ type: "text" }))
export type ColumnType =
  | 'serial' | 'integer' | 'bigint' | 'numeric'
  | 'text' | 'varchar' | 'boolean'
  | 'timestamptz' | 'date' | 'uuid' | 'jsonb';

// Tout ce que l'ORM sait d'UNE colonne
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

// Tout ce que l'ORM sait d'UNE entité (une classe déclarée avec defineEntity)
export interface EntityMetadata<T = unknown> {
  target: EntityClass<T>;          // la classe elle-même, pour faire `new target()`
  tableName: string;
  columns: ColumnMetadata[];
  primaryColumn: ColumnMetadata;   // raccourci vers la colonne de clé primaire

  // Retrouve une colonne par son nom TypeScript, ou lève une OrmError
  findColumn(propertyName: string): ColumnMetadata;
}

// "Une classe qu'on peut instancier sans argument" : new User()
export type EntityClass<T = unknown> = new () => T;

// Erreur propre à l'ORM, pour la distinguer des autres erreurs (instanceof OrmError)
export class OrmError extends Error {
  override name = 'OrmError';
}

// createdAt -> created_at : convention de nommage des colonnes SQL
export function toSnakeCase(name: string): string {
  return name.replace(/([a-z0-9])([A-Z])/g, '$1_$2').toLowerCase();
}

// Le registre central : une seule instance, exportée en bas du fichier (metadataStorage)
class MetadataStorage {
  // classe -> ses métadonnées complètes
  private readonly entities = new Map<Function, EntityMetadata<any>>();

  // Appelé par defineEntity() : vérifie puis enregistre l'entité
  addEntity(target: EntityClass, tableName: string, columns: ColumnMetadata[]): void {
    // Une entité sans clé primaire (ou avec deux) ne pourrait pas être retrouvée par son id
    const primaries = columns.filter((c) => c.primary);
    if (primaries.length !== 1) {
      throw new OrmError(`defineEntity ${target.name} : exactement 1 colonne primaire attendue, ${primaries.length} trouvée(s)`);
    }

    // Index nom TypeScript -> colonne, pour que findColumn soit instantané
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

  // Lu par le Repository : les métadonnées d'une classe, ou une erreur si elle n'a pas été déclarée
  get<T>(target: EntityClass<T>): EntityMetadata<T> {
    const metadata = this.entities.get(target);
    if (!metadata) throw new OrmError(`${target.name} n'est pas une entité (oubli de defineEntity ?)`);
    return metadata as EntityMetadata<T>;
  }
}

export const metadataStorage = new MetadataStorage();
