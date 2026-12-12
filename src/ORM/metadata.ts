
// metadata.ts — le "cerveau" de l'ORM.
// Les décorateurs ne font qu'enregistrer des infos ici ; tout le reste
// (query builder, repository, DDL) lit ces métadonnées.

// Types SQL qu'une colonne peut avoir (@Column({ type: "text" }))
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

// Tout ce que l'ORM sait d'UNE entité (une classe décorée avec @Entity)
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
  // Les décorateurs de propriété s'exécutent AVANT @Entity :
  // on stocke donc les colonnes par prototype en attendant la classe.
  private readonly columnsByPrototype = new WeakMap<object, ColumnMetadata[]>();
  // Le résultat final : classe -> ses métadonnées complètes
  private readonly entities = new Map<Function, EntityMetadata<any>>();

  // Appelé par @Column / @PrimaryGeneratedColumn : ajoute la colonne à la liste en attente
  addColumn(metadata: DecoratorMetadataObject, column: ColumnMetadata): void {
    const list = this.columnsByPrototype.get(metadata) ?? [];
    list.push(column);
    this.columnsByPrototype.set(metadata, list);
  }

  // Appelé par @Entity, une fois tous les champs décorés : assemble l'entité complète
  addEntity(target: EntityClass, tableName: string, metadata: DecoratorMetadataObject ): void {
    // Héritage : on remonte la chaîne des métadonnées (classe parente d'abord),
    // pour récupérer aussi les colonnes déclarées dans une classe mère.
    const chain: object[] = [];
    for (let p = metadata as object; p && p !== Object.prototype; p = Object.getPrototypeOf(p)) {
      chain.unshift(p);
    }
    const columns = chain.flatMap((p) => this.columnsByPrototype.get(p) ?? []);

    // Une entité sans clé primaire (ou avec deux) ne pourrait pas être retrouvée par son id
    const primaries = columns.filter((c) => c.primary);
    if (primaries.length !== 1) {
      throw new OrmError(`@Entity ${target.name} : exactement 1 colonne primaire attendue, ${primaries.length} trouvée(s)`);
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

  // Lu par le Repository : les métadonnées d'une classe, ou une erreur si elle n'est pas décorée
  get<T>(target: EntityClass<T>): EntityMetadata<T> {
    const metadata = this.entities.get(target);
    if (!metadata) throw new OrmError(`${target.name} n'est pas une entité (oubli de @Entity ?)`);
    return metadata as EntityMetadata<T>;
  }
}

export const metadataStorage = new MetadataStorage();
