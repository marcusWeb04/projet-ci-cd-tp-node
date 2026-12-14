import { randomUUID } from "node:crypto";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import type { IncomingMessage, ServerResponse } from "node:http";
import { HttpError, forbidden, unauthorized, type AuthContext } from "@ohrapif/framework";
import { hasher, issueToken, getDummyHash } from "../auth.ts";
import { db } from "../db.ts";
import { User } from "../models/User.ts";
import { parseId, readJsonBody, readRawBody } from "./http.ts";

const UPLOADS_DIR = process.env.UPLOADS_DIR ?? "uploads";

function json(res: ServerResponse, status: number, body: unknown): void {
  res.writeHead(status, { "Content-Type": "application/json" });
  res.end(JSON.stringify(body));
}

// données externes = unknown, vérifiées avant usage
function parseEmail(value: unknown): string {
  if (typeof value !== "string") throw new HttpError(400, "email est requis (chaîne de caractères)");
  const email = value.trim().toLowerCase();
  if (email.length > 255 || !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) {
    throw new HttpError(400, "email invalide");
  }
  return email;
}

function parsePassword(value: unknown): string {
  if (typeof value !== "string") throw new HttpError(400, "password est requis (chaîne de caractères)");
  if (value.length < 8 || value.length > 200) {
    throw new HttpError(400, "password doit contenir entre 8 et 200 caractères");
  }
  return value;
}

function parseDisplayName(value: unknown): string {
  if (typeof value !== "string") throw new HttpError(400, "displayName est requis (chaîne de caractères)");
  const name = value.trim();
  if (name.length === 0 || name.length > 100) {
    throw new HttpError(400, "displayName doit contenir entre 1 et 100 caractères");
  }
  return name;
}

function toJson(user: User) {
  return {
    id: user._id,
    email: user._email,
    displayName: user._displayName,
    role: user._role,
    avatarUrl: user._avatarPath ? `/uploads/${user._avatarPath}` : null,
    createdAt: user._createdAt,
    updatedAt: user._updatedAt,
  };
}

// l'utilisateur authentifié est posé sur req.auth par createTokenAuth
function requireAuthUser(req: IncomingMessage): AuthContext {
  if (req.auth === undefined) throw unauthorized();
  return req.auth;
}

export default class UserController {
  // POST /register — hash AVANT enregistrement ; doublon d'email -> 23505 -> 409 (onError)
  async register(req: IncomingMessage, res: ServerResponse): Promise<void> {
    const body = await readJsonBody(req);
    const email = parseEmail(body.email);
    const password = parsePassword(body.password);
    const displayName = body.displayName === undefined
      ? email.split("@")[0]!
      : parseDisplayName(body.displayName);

    const user = new User();
    user._email = email;
    user._password = await hasher.hash(password);
    user._displayName = displayName;
    // role / avatar / dates : laissés undefined -> DEFAULT de la base
    const saved = await db.getRepository(User).save(user);
    json(res, 201, { message: "compte créé", data: toJson(saved) });
  }

  // POST /login — réponse IDENTIQUE si compte inexistant ou mot de passe faux
  async login(req: IncomingMessage, res: ServerResponse): Promise<void> {
    const body = await readJsonBody(req);
    const email = parseEmail(body.email);
    const password = parsePassword(body.password);

    const row = (await db.table("users").where("email", "=", email).limit(1).execute())[0];
    if (row === undefined) {
      await hasher.verify(password, await getDummyHash()); // même coût qu'un vrai verify
      throw unauthorized("Invalid credentials");           // même réponse (401 + header)
    }
    if (!(await hasher.verify(password, row.password as string))) {
      throw unauthorized("Invalid credentials");
    }
    const { token, expiresIn } = issueToken(String(row.id), row.role as string);
    json(res, 200, { message: "connecté", data: { token, expiresIn } });
  }

  // GET /me — profil courant (401 sans jeton via requireAuthUser)
  async me(req: IncomingMessage, res: ServerResponse): Promise<void> {
    const auth = requireAuthUser(req);
    const user = await db.getRepository(User).findOne(auth.userId);
    if (user === null) throw unauthorized("Invalid token");
    json(res, 200, { message: "profil courant", data: toJson(user) });
  }

  // PATCH /me — changement du nom affiché
  async updateMe(req: IncomingMessage, res: ServerResponse): Promise<void> {
    const auth = requireAuthUser(req);
    const body = await readJsonBody(req);
    const user = await db.getRepository(User).findOne(auth.userId);
    if (user === null) throw unauthorized("Invalid token");
    if ("displayName" in body) user._displayName = parseDisplayName(body.displayName);
    user._updatedAt = new Date();
    const updated = await db.getRepository(User).save(user); // le hash n'est pas réécrit (select: false)
    json(res, 200, { message: "profil mis à jour", data: toJson(updated) });
  }

  // POST /me/avatar — téléversement binaire (PNG/JPEG/GIF/WebP, 2 Mo max)
  async uploadAvatar(req: IncomingMessage, res: ServerResponse): Promise<void> {
    const auth = requireAuthUser(req);
    const buffer = await readRawBody(req, 2_000_000);
    const kind = sniffImage(buffer);
    if (kind === null) throw new HttpError(415, "type de fichier non supporté (image attendue)");

    const filename = `${randomUUID()}.${kind}`;
    await mkdir(UPLOADS_DIR, { recursive: true });
    await writeFile(path.join(UPLOADS_DIR, filename), buffer);

    const user = await db.getRepository(User).findOne(auth.userId);
    if (user === null) throw unauthorized("Invalid token");
    user._avatarPath = filename;
    user._updatedAt = new Date();
    const updated = await db.getRepository(User).save(user);
    json(res, 200, { message: "avatar mis à jour", data: toJson(updated) });
  }

  // POST /logout — aucune révocation : le client abandonne le jeton,
  // l'expiration reste le mécanisme de sécurité.
  async logout(_req: IncomingMessage, res: ServerResponse): Promise<void> {
    res.writeHead(204);
    res.end();
  }

  // GET /users — 401 sans jeton (requireAuthUser), 403 avec un rôle insuffisant
  async index(req: IncomingMessage, res: ServerResponse): Promise<void> {
    const auth = requireAuthUser(req);
    if (auth.role !== "admin") throw forbidden();
    const users = await db.getRepository(User).find();
    json(res, 200, { message: "utilisateurs", data: users.map(toJson) });
  }

  // GET /users/:id
  async show(req: IncomingMessage, res: ServerResponse, params: { id: string }): Promise<void> {
    const auth = requireAuthUser(req);
    if (auth.role !== "admin") throw forbidden();
    const id = parseId(params.id);
    const user = await db.getRepository(User).findOne(id);
    if (user === null) return json(res, 404, { message: "Utilisateur introuvable" });
    json(res, 200, { message: `utilisateur ${id}`, data: toJson(user) });
  }
}

function sniffImage(buf: Buffer): "png" | "jpg" | "gif" | "webp" | null {
  if (buf.subarray(0, 4).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47]))) return "png";
  if (buf.subarray(0, 3).equals(Buffer.from([0xff, 0xd8, 0xff]))) return "jpg";
  if (buf.subarray(0, 3).equals(Buffer.from([0x47, 0x49, 0x46]))) return "gif";
  if (buf.subarray(0, 4).toString("latin1") === "RIFF" && buf.subarray(8, 12).toString("latin1") === "WEBP") return "webp";
  return null;
}
