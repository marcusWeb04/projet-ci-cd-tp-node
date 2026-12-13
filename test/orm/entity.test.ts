// entity.test.ts — vérifie ce que defineEntity, Column et PrimaryGeneratedColumn
// enregistrent dans metadataStorage. Lancer avec : npm test
// Chaque test déclare sa propre classe : le registre est global, mais deux classes
// différentes ne se marchent jamais dessus.
import { describe, expect, it } from "vitest";
import { Column, defineEntity, PrimaryGeneratedColumn } from "../../packages/framework/src/index.ts"
import { metadataStorage } from "../../packages/framework/src/orm/metadata.ts";

describe("defineEntity", () => {
  it("enregistre la classe avec son nom de table", () => {
    class User {}
    defineEntity(User, "users", { _id: PrimaryGeneratedColumn() });

    const meta = metadataStorage.get(User);

    expect(meta.target).toBe(User);
    expect(meta.tableName).toBe("users");
  });

  it("PrimaryGeneratedColumn déclare une clé primaire serial, unique et non nulle", () => {
    class Account {}
    defineEntity(Account, "accounts", { _id: PrimaryGeneratedColumn() });

    expect(metadataStorage.get(Account).primaryColumn).toEqual({
      propertyName: "_id",
      columnName: "id",
      type: "serial",
      primary: true,
      nullable: false,
      unique: true,
      select: true,
    });
  });

  it("Column sans option déduit le nom SQL et applique les valeurs par défaut", () => {
    class Journey {}
    defineEntity(Journey, "journeys", {
      _id: PrimaryGeneratedColumn(),
      _createdAt: Column({ type: "timestamptz" }),
    });

    expect(metadataStorage.get(Journey).findColumn("_createdAt")).toEqual({
      propertyName: "_createdAt",
      columnName: "created_at",
      type: "timestamptz",
      primary: false,
      nullable: false,
      unique: false,
      default: undefined,
      select: true,
    });
  });

  it("Column respecte toutes les options fournies", () => {
    class Member {}
    defineEntity(Member, "members", {
      _id: PrimaryGeneratedColumn(),
      _password: Column({
        type: "text",
        name: "pwd_hash",
        nullable: true,
        unique: true,
        default: "''",
        select: false,
      }),
    });

    expect(metadataStorage.get(Member).findColumn("_password")).toEqual({
      propertyName: "_password",
      columnName: "pwd_hash",
      type: "text",
      primary: false,
      nullable: true,
      unique: true,
      default: "''",
      select: false,
    });
  });

  it("garde les colonnes dans l'ordre d'écriture", () => {
    class Step {}
    defineEntity(Step, "steps", {
      _id: PrimaryGeneratedColumn(),
      _title: Column({ type: "text" }),
      _position: Column({ type: "integer" }),
    });

    expect(metadataStorage.get(Step).columns.map((c) => c.columnName)).toEqual([
      "id",
      "title",
      "position",
    ]);
  });
});
