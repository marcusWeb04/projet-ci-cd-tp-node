// driver.ts — le contrat : ce que l'ORM attend de n'importe quel driver.
// Une ligne de résultat = un objet { nom_colonne: valeur }.
export type Row = Record<string, unknown>;

// Tout ce qui sait exécuter une requête : le pool, OU une connexion en transaction.
export interface Queryable {
  // sql avec des marqueurs $1, $2... ; params = les valeurs dans le même ordre
  query(sql: string, params?: unknown[]): Promise<Row[]>;
}

export interface Driver extends Queryable {
  // fn reçoit une connexion dédiée : toutes ses requêtes sont dans la même transaction
  transaction<T>(fn: (tx: Queryable) => Promise<T>): Promise<T>;
  close(): Promise<void>;
}
