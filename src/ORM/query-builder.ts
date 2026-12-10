import pg from "pg";
import type { Queryable, Row } from "./driver.ts";

const OPERATORS = ["=", "!=", "<", "<=", ">", ">=", "LIKE", "ILIKE"] as const;
export type Operator = (typeof OPERATORS)[number];

export type Query = { sql: string; params: unknown[] };

const DIRECTIONS = ["asc", "desc"] as const;
export type Direction = (typeof DIRECTIONS)[number];

// "IS NULL" / "IS NOT NULL" : fixés par whereNull / whereNotNull, jamais par l'appelant, et sans valeur
type Condition = {
  column: string;
  operator: Operator | "IS NULL" | "IS NOT NULL";
  value: unknown;
};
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

// "email" -> "email"   |   "users.email" -> "users"."email"   |   "email; DROP" -> erreur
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

export class QueryBuilder {
  private readonly db: Queryable;
  private readonly tableName: string;
  private readonly columns: string[] = [];
  private readonly conditions: Condition[] = [];
  private readonly orders: Order[] = [];
  private readonly joins: Join[] = [];
  private readonly aggregates: Aggregate[] = [];
  private readonly groups: string[] = [];
  private limitValue: number | null = null;
  private offsetValue: number | null = null;
  private mode: "delete" | "select" | "insert" | "update" = "select";
  private data: Row = {};

  constructor(db: Queryable, tableName: string) {
    this.db = db;
    this.tableName = tableName;
  }

  // MODÈLE : range les colonnes, puis renvoie this pour permettre le chaînage
  select(...columns: string[]): this {
    this.columns.push(...columns);
    return this;
  }

  where(column: string, operator: Operator, value: unknown): this {
    if (!OPERATORS.includes(operator)) {
      throw new Error(`Not permitted : ${operator}`);
    }
    this.conditions.push({ column, operator, value });
    return this;
  }

  // whereNull("deleted_at")  ->  WHERE "deleted_at" IS NULL   (aucun paramètre : il n'y a pas de valeur)
  whereNull(column: string): this {
    this.conditions.push({ column, operator: "IS NULL", value: undefined });
    return this;
  }

  // whereNotNull("avatar_path")  ->  WHERE "avatar_path" IS NOT NULL
  whereNotNull(column: string): this {
    this.conditions.push({ column, operator: "IS NOT NULL", value: undefined });
    return this;
  }

  orderBy(column: string, direction: Direction = "asc"): this {
    if (!DIRECTIONS.includes(direction)) {
      throw new Error(`Not permitted: ${direction}`);
    }
    this.orders.push({ column, direction });
    return this;
  }

  // join('posts', 'posts.user_id', 'users.id')  ->  INNER JOIN "posts" ON "posts"."user_id" = "users"."id"
  join(table: string, left: string, right: string): this {
    return this.addJoin("INNER", table, left, right);
  }

  leftJoin(table: string, left: string, right: string): this {
    return this.addJoin("LEFT", table, left, right);
  }

  rightJoin(table: string, left: string, right: string): this {
    return this.addJoin("RIGHT", table, left, right);
  }

  fullJoin(table: string, left: string, right: string): this {
    return this.addJoin("FULL", table, left, right);
  }

  private addJoin(type: Join["type"], table: string, left: string, right: string): this {
    this.joins.push({ type, table, left, right });
    return this;
  }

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

  insert(data: Row): this {
    if (Object.keys(data).length === 0) {
      throw new Error("insert() needs at least one column");
    }
    this.mode = "insert";
    this.data = data;
    return this;
  }

  update(data: Row): this {
    if (Object.keys(data).length === 0) {
      throw new Error("update() needs at least one column");
    }
    this.mode = "update";
    this.data = data;
    return this;
  }

  delete(): this {
    this.mode = "delete";
    return this;
  }

  private insertSQL(): Query {
    const keys = Object.keys(this.data);
    const params = Object.values(this.data);
    const cols = keys.map(identifier).join(", ");
    const values = keys.map((key, index) => `$${index + 1}`).join(", ");
    const sql = `INSERT INTO ${identifier(this.tableName)} (${cols}) VALUES (${values}) RETURNING *`;
    return { sql, params };
  }

  private updateSQL(): Query {
    const params = Object.values(this.data);
    const set = Object.keys(this.data)
      .map((key, index) => `${identifier(key)} = $${index + 1}`)
      .join(", ");
    const where = this.whereSQL(params);
    if (where === "") {
      throw new Error("update() without where() is not allowed: it would modify every row");
    }
    const sql = `UPDATE ${identifier(this.tableName)} SET ${set}${where} RETURNING *`;
    return { sql, params };
  }

  private deleteSQL(): Query {
    const params: unknown[] = [];
    const where = this.whereSQL(params);
    if (where === "") {
      throw new Error("delete() without where() is not allowed: it would delete every row");
    }
    const sql = `DELETE FROM ${identifier(this.tableName)}${where} RETURNING *`;
    return { sql, params };
  }

  private addAggregate(fn: Aggregate["fn"], column: string, alias: string): this {
    this.aggregates.push({ fn, column, alias });
    return this;
  }

  groupBy(...columns: string[]): this {
    this.groups.push(...columns);
    return this;
  }

  limit(n: number): this {
    if (!Number.isInteger(n) || n < 0) {
      throw new Error(`Invalid limit : n < 0: ${n}`);
    }
    this.limitValue = n;

    return this;
  }

  offset(n: number): this {
    if (!Number.isInteger(n) || n < 0) {
      throw new Error(`Invalid offset : n < 0: ${n}`);
    }
    this.offsetValue = n;

    return this;
  }

  // Renvoie " WHERE ..." (ou "" s'il n'y a aucune condition) et remplit params.
  private whereSQL(params: unknown[]): string {
    if (this.conditions.length === 0) {
      return "";
    }
    const where = this.conditions
      .map((condition) => {
        if (condition.operator === "IS NULL" || condition.operator === "IS NOT NULL") {
          return `${identifier(condition.column)} ${condition.operator}`;
        }
        params.push(condition.value);
        return `${identifier(condition.column)} ${condition.operator} $${params.length}`;
      })
      .join(" AND ");
    return ` WHERE ${where}`;
  }

  toSQL(): Query {
    if (this.mode === "insert") return this.insertSQL();
    if (this.mode === "update") return this.updateSQL();
    if (this.mode === "delete") return this.deleteSQL();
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
  async execute(): Promise<Row[]> {
    const { sql, params } = this.toSQL();
    return this.db.query(sql, params);
  }

  async executeAs<T>(map: (row: Row) => T): Promise<T[]> {
    const rows = await this.execute();
    return rows.map((row) => map(row));
  }
}
