// driver.ts — le contrat : ce que l'ORM attend de n'importe quel driver.
// Une ligne de résultat = un objet { nom_colonne: valeur }.
export type Row = Record<string, unknown>;

// Tout ce qui sait exécuter une requête : le pool, OU une connexion en transaction.
export interface Queryable {
  // sql avec des marqueurs $1, $2... ; params = les valeurs dans le même ordre
  query(sql: string, params?: unknown[]): Promise<Row[]>;
}

// Un driver complet : exécute des requêtes, ouvre des transactions, et se ferme proprement.
// Le QueryBuilder ne dépend que de Queryable : il marche aussi bien avec le pool qu'avec une transaction.
export interface Driver extends Queryable {
  // fn reçoit une connexion dédiée : toutes ses requêtes sont dans la même transaction
  transaction<T>(fn: (tx: Queryable) => Promise<T>): Promise<T>;
  // Ferme toutes les connexions (arrêt de l'application)
  close(): Promise<void>;
}
