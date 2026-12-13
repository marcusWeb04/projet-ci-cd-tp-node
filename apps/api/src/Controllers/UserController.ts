// UserController.ts — lecture des utilisateurs via l'ORM (db.ts).
import type { IncomingMessage, ServerResponse } from "node:http";
import { db } from "../db.ts";
import { User } from "../models/User.ts";

function json(res: ServerResponse, status: number, body: unknown): void {
  res.writeHead(status, { "Content-Type": "application/json" });
  res.end(JSON.stringify(body));
}

// Ce que l'API renvoie : sans les _ des champs, et jamais le mot de passe
// (déjà absent grâce à select: false dans l'entité)
function toJson(user: User) {
  return {
    id: user._id,
    email: user._email,
    displayName: user._displayName,
    role: user._role,
    avatarPath: user._avatarPath,
    createdAt: user._createdAt,
    updatedAt: user._updatedAt,
  };
}

export default class UserController {
  // GET /users
  async index(_req: IncomingMessage, res: ServerResponse): Promise<void> {
    const users = await db.getRepository(User).find();
    json(res, 200, users.map(toJson));
  }

  // GET /users/{id}
  async show(_req: IncomingMessage, res: ServerResponse, params: { id: string }): Promise<void> {
    const id = Number(params.id);
    if (!Number.isInteger(id)) return json(res, 400, { error: "Identifiant invalide" });

    const user = await db.getRepository(User).findOne(id);
    if (!user) return json(res, 404, { error: "Utilisateur introuvable" });
    json(res, 200, toJson(user));
  }
}
