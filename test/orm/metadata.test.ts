// metadata.test.ts — vérifie le registre central de l'ORM (metadataStorage)
// et toutes ses erreurs. Lancer avec : npm test
import { describe, expect, it } from "vitest";
import { Column, defineEntity, PrimaryGeneratedColumn } from "../../packages/framework/src/index.ts";
import { metadataStorage, OrmError, toSnakeCase } from "../../packages/framework/src/orm/metadata.ts";

describe("toSnakeCase", () => {
  it("convertit le camelCase en snake_case", () => {
    expect(toSnakeCase("createdAt")).toBe("created_at");
    expect(toSnakeCase("avatarPath2Url")).toBe("avatar_path2_url");
  });

  it("laisse un nom déjà en minuscules tel quel", () => {
    expect(toSnakeCase("email")).toBe("email");
  });
});

describe("OrmError", () => {
  it("est une Error nommée OrmError", () => {
    const error = new OrmError("boom");

    expect(error).toBeInstanceOf(Error);
    expect(error.name).toBe("OrmError");
    expect(error.message).toBe("boom");
  });
});

describe("metadataStorage", () => {
  it("findColumn retrouve une colonne par son nom TypeScript", () => {
    class User {}
    defineEntity(User, "users", {
      _id: PrimaryGeneratedColumn(),
      _email: Column({ type: "text" }),
    });

    expect(metadataStorage.get(User).findColumn("_email").columnName).toBe("email");
  });

  it("findColumn refuse une propriété inconnue", () => {
    class User {}
    defineEntity(User, "users", { _id: PrimaryGeneratedColumn() });

    expect(() => metadataStorage.get(User).findColumn("_nope")).toThrow(
      'Propriété inconnue "_nope" sur User',
    );
  });

  it("get refuse une classe jamais déclarée", () => {
    class NotAnEntity {}

    expect(() => metadataStorage.get(NotAnEntity)).toThrow(OrmError);
    expect(() => metadataStorage.get(NotAnEntity)).toThrow(
      "NotAnEntity n'est pas une entité (oubli de defineEntity ?)",
    );
  });

  it("refuse une entité sans clé primaire", () => {
    class Log {}

    expect(() => defineEntity(Log, "logs", { _message: Column({ type: "text" }) })).toThrow(
      "defineEntity Log : exactement 1 colonne primaire attendue, 0 trouvée(s)",
    );
  });

  it("refuse une entité avec deux clés primaires", () => {
    class Pair {}

    expect(() =>
      defineEntity(Pair, "pairs", { _a: PrimaryGeneratedColumn(), _b: PrimaryGeneratedColumn() }),
    ).toThrow("exactement 1 colonne primaire attendue, 2 trouvée(s)");
  });
});
