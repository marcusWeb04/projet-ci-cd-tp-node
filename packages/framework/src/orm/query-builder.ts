// query-builder.ts — construit une requête SQL morceau par morceau, puis l'exécute.
//
// Règle de sécurité centrale : aucune valeur n'est jamais collée dans le texte SQL.
//   - les VALEURS (18, "a@b.fr"...) partent dans `params` et sont remplacées par $1, $2... :
//     c'est PostgreSQL qui les insère, sans jamais les interpréter comme du SQL ;
//   - les NOMS (tables, colonnes) ne peuvent pas être liés en $n : ils sont validés
//     par une regex puis échappés (voir identifier()) ;
//   - les mots-clés (opérateurs, directions, types de jointure, agrégats) viennent
//     de listes fermées : l'appelant ne peut jamais en inventer un.
//
// Le builder ne connaît ni HTTP ni l'ORM : il reçoit juste "quelque chose qui sait exécuter du SQL".
import pg from "pg";
import type { Queryable, Row } from "./driver.ts";

// Opérateurs autorisés dans un WHERE. `as const` fige la liste, et Operator devient
// le type "=" | "!=" | ... : déduit de la liste, il ne peut jamais en être désynchronisé.
const OPERATORS = ["=", "!=", "<", "<=", ">", ">=", "LIKE", "ILIKE"] as const;
export type Operator = (typeof OPERATORS)[number];

// Résultat de toSQL() : le texte SQL avec ses $n, et les valeurs dans le même ordre.
export type Query = { sql: string; params: unknown[] };

// Directions de tri autorisées, même principe que OPERATORS.
const DIRECTIONS = ["asc", "desc"] as const;
export type Direction = (typeof DIRECTIONS)[number];

// Une condition du WHERE : "colonne OPÉRATEUR valeur".
// "IS NULL" / "IS NOT NULL" : fixés par whereNull / whereNotNull, jamais par l'appelant, et sans valeur
type Condition = {
  column: string;
  operator: Operator | "IS NULL" | "IS NOT NULL";
  value: unknown;
};
// whereAny(["title", "summary"], "ILIKE", "%japon%") : UNE valeur testée sur PLUSIEURS colonnes, reliées par OR
type AnyCondition = { columns: string[]; operator: Operator; value: unknown };
type Order = { column: string; direction: Direction };
// type fixé par la méthode appelée (join, leftJoin...), jamais par l'appelant
type Join = {
  type: "INNER" | "LEFT" | "RIGHT" | "FULL";
  table: string;
  left: string;
  right: string;
};

// fn fixée par la méthode appelée (count, sum...), jamais par l'appelant
type Aggregate = {
  fn: "COUNT" | "SUM" | "AVG" | "MIN" | "MAX";
  column: string; // "*" accepté uniquement pour COUNT
  alias: string; // nom de la colonne résultat : COUNT(*) AS "count"
};

// Protège un nom de table ou de colonne avant de l'écrire dans le SQL.
// "email" -> "email"   |   "users.email" -> "users"."email"   |   "email; DROP" -> erreur
// Chaque morceau entre les points doit être un identifiant simple (lettres, chiffres, _),
// puis pg.escapeIdentifier l'entoure de guillemets doubles.
function identifier(name: string): string {
  return name
    .split(".")
    .map((part) => {
      if (!/^[A-Za-z_][A-Za-z0-9_]*$/.test(part)) {
        throw new Error(`Invalid Name : ${name}`);
      }
      return pg.escapeIdentifier(part);
    })
    .join(".");
}

// Utilisation : new QueryBuilder(db, "users").where("age", ">", 18).limit(10).execute()
// Chaque méthode RANGE une information et renvoie `this` (chaînage) ;
// le SQL n'est assemblé qu'à la fin, par toSQL().
export class QueryBuilder {
  // Ce qui exécutera la requête : le pool, ou une connexion dans une transaction
  private readonly db: Queryable;
  private readonly tableName: string;
  // Les "tiroirs" remplis par les méthodes de chaînage, puis lus par toSQL()
  private readonly columns: string[] = [];
  private readonly conditions: Condition[] = [];
  private readonly anyConditions: AnyCondition[] = [];
  private readonly orders: Order[] = [];
  private readonly joins: Join[] = [];
  private readonly aggregates: Aggregate[] = [];
  private readonly groups: string[] = [];
  private limitValue: number | null = null;
  private offsetValue: number | null = null;
  // Type de requête : SELECT par défaut, changé par insert() / update() / delete()
  private mode: "delete" | "select" | "insert" | "update" = "select";
  // Colonnes et valeurs à écrire (INSERT / UPDATE) : { email: "a@b.fr", role: "user" }
  private data: Row = {};

  constructor(db: Queryable, tableName: string) {
    this.db = db;
    this.tableName = tableName;
  }

  // select("email", "age") -> SELECT "email", "age"   (rien de sélectionné = SELECT *)
  select(...columns: string[]): this {
    this.columns.push(...columns);
    return this;
  }

  // where("age", ">", 18) -> WHERE "age" > $1   params: [18]   (plusieurs where() sont reliés par AND)
  where(column: string, operator: Operator, value: unknown): this {
    // Le type Operator ne protège qu'à la compilation : une valeur venue d'HTTP
    // peut contenir n'importe quoi, d'où cette vérification à l'exécution.
    if (!OPERATORS.includes(operator)) {
      throw new Error(`Not permitted : ${operator}`);
    }
    this.conditions.push({ column, operator, value });
    return this;
  }

  // whereNull("deleted_at")  ->  WHERE "deleted_at" IS NULL   (aucun paramètre : il n'y a pas de valeur)
  // Sert aux suppressions logiques : n'afficher que les lignes non supprimées.
  whereNull(column: string): this {
    this.conditions.push({ column, operator: "IS NULL", value: undefined });
    return this;
  }

  // whereNotNull("avatar_path")  ->  WHERE "avatar_path" IS NOT NULL
  whereNotNull(column: string): this {
    this.conditions.push({ column, operator: "IS NOT NULL", value: undefined });
    return this;
  }

  // whereAny(["title", "summary"], "ILIKE", "%japon%")
  //   ->  WHERE ("title" ILIKE $1 OR "summary" ILIKE $1)      params: ["%japon%"]
  // Sert à la recherche : trouver le texte dans l'une OU l'autre des colonnes.
  whereAny(columns: string[], operator: Operator, value: unknown): this {
    if (!OPERATORS.includes(operator)) {
      throw new Error(`Not permitted : ${operator}`);
    }
    // Sans colonne, on produirait "()" : du SQL invalide
    if (columns.length === 0) {
      throw new Error("Columns is empty");
    }

    this.anyConditions.push({ columns, operator, value });

    return this;
  }

  // orderBy("created_at", "desc") -> ORDER BY "created_at" desc
  orderBy(column: string, direction: Direction = "asc"): this {
    // Même raison que dans where() : le type ne suffit pas face à une valeur venue d'HTTP
    if (!DIRECTIONS.includes(direction)) {
      throw new Error(`Not permitted: ${direction}`);
    }
    this.orders.push({ column, direction });
    return this;
  }

  // Jointures : la méthode choisie fixe le type, l'appelant ne fournit que des noms.
  // join('posts', 'posts.user_id', 'users.id')  ->  INNER JOIN "posts" ON "posts"."user_id" = "users"."id"
  join(table: string, left: string, right: string): this {
    return this.addJoin("INNER", table, left, right);
  }

  // LEFT : garde toutes les lignes de la table de départ, même sans correspondance
  leftJoin(table: string, left: string, right: string): this {
    return this.addJoin("LEFT", table, left, right);
  }

  // RIGHT : garde toutes les lignes de la table jointe, même sans correspondance
  rightJoin(table: string, left: string, right: string): this {
    return this.addJoin("RIGHT", table, left, right);
  }

  // FULL : garde toutes les lignes des deux côtés
  fullJoin(table: string, left: string, right: string): this {
    return this.addJoin("FULL", table, left, right);
  }

  // Code commun aux 4 jointures
  private addJoin(type: Join["type"], table: string, left: string, right: string): this {
    this.joins.push({ type, table, left, right });
    return this;
  }

  // Agrégats : un calcul sur un groupe de lignes, avec un alias par défaut.
  // count() -> COUNT(*) AS "count"   |   sum('price', 'total') -> SUM("price") AS "total"
  count(column = "*", alias = "count"): this {
    return this.addAggregate("COUNT", column, alias);
  }

  sum(column: string, alias = "sum"): this {
    return this.addAggregate("SUM", column, alias);
  }

  avg(column: string, alias = "avg"): this {
    return this.addAggregate("AVG", column, alias);
  }

  min(column: string, alias = "min"): this {
    return this.addAggregate("MIN", column, alias);
  }

  max(column: string, alias = "max"): this {
    return this.addAggregate("MAX", column, alias);
  }

  // insert({ email: "a@b.fr" }) : passe en mode INSERT. Le SQL sera fabriqué par toSQL().
  insert(data: Row): this {
    // Un INSERT sans colonne produirait "()" : du SQL invalide
    if (Object.keys(data).length === 0) {
      throw new Error("insert() needs at least one column");
    }
    this.mode = "insert";
    this.data = data;
    return this;
  }

  // update({ role: "admin" }).where("id", "=", 7) : passe en mode UPDATE.
  update(data: Row): this {
    if (Object.keys(data).length === 0) {
      throw new Error("update() needs at least one column");
    }
    this.mode = "update";
    this.data = data;
    return this;
  }

  // where("id", "=", 7).delete() : passe en mode DELETE.
  delete(): this {
    this.mode = "delete";
    return this;
  }

  // INSERT INTO "users" ("email", "role") VALUES ($1, $2) RETURNING *   params: ["a@b.fr", "user"]
  // RETURNING * renvoie la ligne créée, avec l'id généré par la base.
  private insertSQL(): Query {
    const keys = Object.keys(this.data);
    const params = Object.values(this.data);
    const cols = keys.map(identifier).join(", ");
    // Un $n par colonne, dans le même ordre que params
    const values = keys.map((key, index) => `$${index + 1}`).join(", ");
    const sql = `INSERT INTO ${identifier(this.tableName)} (${cols}) VALUES (${values}) RETURNING *`;
    return { sql, params };
  }

  // UPDATE "users" SET "role" = $1 WHERE "id" = $2 RETURNING *   params: ["admin", 7]
  private updateSQL(): Query {
    // Les valeurs du SET d'abord ($1, $2...) ...
    const params = Object.values(this.data);
    const set = Object.keys(this.data)
      .map((key, index) => `${identifier(key)} = $${index + 1}`)
      .join(", ");
    // ... puis whereSQL ajoute celles du WHERE à la suite, en continuant la numérotation
    const where = this.whereSQL(params);
    // Garde-fou : un UPDATE sans WHERE modifierait toute la table
    if (where === "") {
      throw new Error("update() without where() is not allowed: it would modify every row");
    }
    const sql = `UPDATE ${identifier(this.tableName)} SET ${set}${where} RETURNING *`;
    return { sql, params };
  }

  // DELETE FROM "users" WHERE "id" = $1 RETURNING *   params: [7]
  private deleteSQL(): Query {
    const params: unknown[] = [];
    const where = this.whereSQL(params);
    // Garde-fou : un DELETE sans WHERE viderait toute la table
    if (where === "") {
      throw new Error("delete() without where() is not allowed: it would delete every row");
    }
    const sql = `DELETE FROM ${identifier(this.tableName)}${where} RETURNING *`;
    return { sql, params };
  }

  // Code commun aux 5 agrégats
  private addAggregate(fn: Aggregate["fn"], column: string, alias: string): this {
    this.aggregates.push({ fn, column, alias });
    return this;
  }

  // groupBy("journey_id") -> GROUP BY "journey_id" : un résultat d'agrégat par valeur de la colonne
  groupBy(...columns: string[]): this {
    this.groups.push(...columns);
    return this;
  }

  // Pagination : ces nombres viennent souvent du client (?limit=10&offset=20),
  // ils passent donc en paramètres liés ($n) dans toSQL().
  // limit(10) -> LIMIT $n : au plus 10 lignes
  limit(n: number): this {
    if (!Number.isInteger(n) || n < 0) {
      throw new Error(`Invalid limit : n < 0: ${n}`);
    }
    this.limitValue = n;

    return this;
  }

  // offset(20) -> OFFSET $n : sauter les 20 premières lignes (page 3 avec 10 lignes par page)
  offset(n: number): this {
    if (!Number.isInteger(n) || n < 0) {
      throw new Error(`Invalid offset : n < 0: ${n}`);
    }
    this.offsetValue = n;

    return this;
  }

  // Renvoie " WHERE ..." (ou "" s'il n'y a aucune condition) et remplit params.
  // params est PARTAGÉ avec l'appelant : les $n continuent après les valeurs déjà présentes
  // (par exemple celles du SET d'un UPDATE).
  private whereSQL(params: unknown[]): string {
    // On rassemble tous les morceaux du WHERE dans `parts`, puis on les relie par AND à la fin
    const parts = this.conditions.map((condition) => {
      // IS NULL / IS NOT NULL : pas de valeur, donc rien dans params et pas de $n
      if (condition.operator === "IS NULL" || condition.operator === "IS NOT NULL") {
        return `${identifier(condition.column)} ${condition.operator}`;
      }
      params.push(condition.value);
      // params.length = numéro de la valeur qu'on vient d'ajouter
      return `${identifier(condition.column)} ${condition.operator} $${params.length}`;
    });

    // Chaque whereAny devient "(a OP $n OR b OP $n)" : une seule valeur, partagée par toutes
    // les colonnes. Les parenthèses empêchent le OR de se mélanger aux AND voisins.
    for (const anyCondition of this.anyConditions) {
      params.push(anyCondition.value);
      const n = params.length;
      const ors = anyCondition.columns
        .map((column) => `${identifier(column)} ${anyCondition.operator} $${n}`)
        .join(" OR ");
      parts.push(`(${ors})`);
    }
    if (parts.length === 0) {
      return "";
    }
    return ` WHERE ${parts.join(" AND ")}`;
  }

  // Assemble la requête finale à partir des tiroirs, sans l'exécuter (pratique pour les tests).
  toSQL(): Query {
    // Les écritures ont chacune leur propre assemblage
    if (this.mode === "insert") return this.insertSQL();
    if (this.mode === "update") return this.updateSQL();
    if (this.mode === "delete") return this.deleteSQL();
    // SELECT : colonnes choisies + agrégats ; "*" si rien n'a été demandé.
    // L'étoile de COUNT(*) reste telle quelle : "*" entre guillemets désignerait une colonne nommée *.
    const selected = this.columns.map(identifier);
    const aggregated = this.aggregates.map(
      (a) => `${a.fn}(${a.column === "*" ? "*" : identifier(a.column)}) as ${identifier(a.alias)}`,
    );
    const all = [...selected, ...aggregated];
    const columns = all.length === 0 ? "*" : all.join(", ");

    const table = identifier(this.tableName);

    let sql = `SELECT ${columns} FROM ${table}`;

    for (const join of this.joins) {
      sql += ` ${join.type} JOIN ${identifier(join.table)} ON ${identifier(join.left)} = ${identifier(join.right)}`;
    }

    // Les clauses s'ajoutent dans l'ordre imposé par SQL : WHERE, GROUP BY, ORDER BY, LIMIT, OFFSET.
    // Un seul tableau params pour toute la requête, pour que les $n se suivent.
    const params: unknown[] = [];
    sql += this.whereSQL(params);

    if (this.groups.length > 0) {
      sql += ` GROUP BY ${this.groups.map(identifier).join(", ")}`;
    }

    if (this.orders.length > 0) {
      const orderBy = this.orders
        .map((order) => `${identifier(order.column)} ${order.direction}`)
        .join(",");
      sql += ` ORDER BY ${orderBy}`;
    }

    if (this.limitValue != null) {
      params.push(this.limitValue);
      sql += ` LIMIT $${params.length}`;
    }

    if (this.offsetValue != null) {
      params.push(this.offsetValue);
      sql += ` OFFSET $${params.length}`;
    }

    return { sql, params };
  }
  // Assemble puis envoie à la base ; renvoie les lignes brutes : [{ id: 1, email: "a@b.fr" }, ...]
  async execute(): Promise<Row[]> {
    const { sql, params } = this.toSQL();
    return this.db.query(sql, params);
  }

  // Comme execute(), mais convertit chaque ligne en objet typé avec la fonction fournie.
  // Le builder ne connaît pas le type final : c'est l'appelant (ex. le Repository) qui sait traduire.
  //   qb.executeAs((row) => String(row.email))  ->  string[]
  async executeAs<T>(map: (row: Row) => T): Promise<T[]> {
    const rows = await this.execute();
    return rows.map((row) => map(row));
  }
}
