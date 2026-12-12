// User.ts — l'entité User (sujet § 3.1) : une classe normale, puis defineEntity()
// qui dit à l'ORM dans quelle table et quelles colonnes la ranger.
import { Column, defineEntity, PrimaryGeneratedColumn } from "../ORM/entity.ts";

export class User {
  // undefined tant que la base n'a pas attribué d'id :
  // c'est ce undefined que Repository.save() regarde pour choisir entre INSERT et UPDATE.
  _id?: number;
  _email?: string;
  _password?: string; // le mot de passe HACHÉ, jamais en clair
  _displayName?: string;
  _role?: string;
  _avatarPath?: string | null;
  _createdAt?: Date;
  _updatedAt?: Date;
}

defineEntity(User, "users", {
  _id: PrimaryGeneratedColumn(),
  _email: Column({ type: "text", unique: true }),
  // select: false -> à exclure des SELECT. ATTENTION : le Repository ne l'applique pas encore,
  // find() / findOne() renvoient toutes les colonnes. Ne jamais renvoyer un User tel quel au client.
  _password: Column({ type: "text", select: false }),
  _displayName: Column({ type: "text" }),
  _role: Column({ type: "text", default: "'user'" }),
  // pas d'avatar à l'inscription
  _avatarPath: Column({ type: "text", nullable: true }),
  _createdAt: Column({ type: "timestamptz", default: "now()" }),
  _updatedAt: Column({ type: "timestamptz", default: "now()" }),
});
