import type { IncomingMessage, ServerResponse } from "node:http";
import { AuthContext, HttpError } from "@ohrapif/framework";


export function send(res: ServerResponse, status: number, body?: unknown): void {
  if (body === undefined) { res.writeHead(status); res.end(); return; }
  res.writeHead(status, { "Content-Type": "application/json" });
  res.end(JSON.stringify(body));
}

export function readJsonBody(req: IncomingMessage): Promise<Record<string, unknown>> {
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = [];
    let size = 0;
    req.on("data", (chunk: Buffer) => {
      size += chunk.length;
      if (size > 10000) { reject(new HttpError(413, "corps trop grand")); req.destroy(); return; }
      chunks.push(chunk);
    });
    req.on("end", () => {
      const raw = Buffer.concat(chunks).toString("utf8").trim();
      if (raw === "") return resolve({});
      try {
        const parsed: unknown = JSON.parse(raw);
        if (parsed === null || typeof parsed !== "object" || Array.isArray(parsed)) {
          throw new HttpError(400, "le corps doit être un objet JSON");
        }
        resolve(parsed as Record<string, unknown>);
      } catch (err) {
        reject(err instanceof HttpError ? err : new HttpError(400, "JSON invalide"));
      }
    });
    req.on("error", () => reject(new HttpError(400, "corps illisible")));
  });
}

export function parseId(raw: string): number {
  const n = Number.parseInt(raw, 10);
  if (!Number.isInteger(n) || n < 1) {
    throw new HttpError(400, `identifiant invalide: ${raw}`);
  }
  return n;
}

export function parseName(value: unknown): string {
  if (typeof value !== "string") throw new HttpError(400, "name est requis (chaîne de caractères)");
  const name = value.trim();
  if (name.length === 0) throw new HttpError(400, "name ne peut pas être vide");
  if (name.length > 100) throw new HttpError(400, "name doit faire au plus 100 caractères");
  return name;
}

export function toIdList(value: unknown): number[] {
  if (value === undefined) return [];
  if (!Array.isArray(value)) throw new HttpError(400, "attendu : tableau d'identifiants");
  return value.map((v) => parseId(String(v)));
}

// erreurs techniques -> statuts HTTP (pg met le SQLSTATE dans err.code)
export function errorResponse(err: unknown): { status: number; message: string } {
  if (err instanceof HttpError) return { status: err.status, message: err.message };
  switch ((err as { code?: string } | null)?.code) {
    case "23514": return { status: 422, message: "données refusées par la base (CHECK)" };
    case "23505": return { status: 409, message: "cet élément existe déjà" };
    case "23503": return { status: 422, message: "élément lié inconnu (clé étrangère)" };
    case "22P02": return { status: 400, message: "identifiant invalide" };
    default:
      console.error(err);
      return { status: 500, message: "erreur interne du serveur" };
  }
}

type Params = { id: string };
type Handler = (req: IncomingMessage, res: ServerResponse, params?: Params) => Promise<void>;

export function handle(fn: Handler): Handler {
  return async (req, res, params) => {
    try {
      await fn(req, res, params);
    } catch (err) {
      if (res.headersSent) {
        res.end();
        return;
      }
      const { status, message } = errorResponse(err);
      send(res, status, { message });
    }
  };
}

export function readRawBody(req: IncomingMessage, maxBytes: number): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = [];
    let size = 0;
    req.on("data", (chunk: Buffer) => {
      size += chunk.length;
      if (size > maxBytes) { reject(new HttpError(413, "fichier trop grand")); req.destroy(); return; }
      chunks.push(chunk);
    });
    req.on("end", () => resolve(Buffer.concat(chunks)));
    req.on("error", () => reject(new HttpError(400, "corps illisible")));
  });
}

export function parseNullableName(value: unknown): string | null {
  if (value === null || value === undefined) return null;
  return parseName(value);
}
export const MAX_PAGE_SIZE = 50;
export const DEFAULT_PAGE_SIZE = 20;

export interface Pagination {
  page: number;
  pageSize: number;
  offset: number;
}

/** Parse l'URL de la requête et renvoie les query params comme URLSearchParams. */
export function getQuery(req: IncomingMessage): URLSearchParams {
  const url = req.url ?? "";
  const qIndex = url.indexOf("?");
  if (qIndex === -1) return new URLSearchParams();
  return new URLSearchParams(url.slice(qIndex + 1));
}

/** Lit la première valeur d'un paramètre de requête. */
export function queryFirst(req: IncomingMessage, key: string): string | undefined {
  return getQuery(req).get(key) ?? undefined;
}

/** Pagination normalisée : page 1-based, pageSize borné à MAX_PAGE_SIZE. */
export function parsePagination(req: IncomingMessage): Pagination {
  const q = getQuery(req);
  let page = Number.parseInt(q.get("page") ?? "1", 10);
  let pageSize = Number.parseInt(q.get("pageSize") ?? String(DEFAULT_PAGE_SIZE), 10);
  if (!Number.isInteger(page) || page < 1) page = 1;
  if (!Number.isInteger(pageSize) || pageSize < 1) pageSize = DEFAULT_PAGE_SIZE;
  if (pageSize > MAX_PAGE_SIZE) pageSize = MAX_PAGE_SIZE;
  return { page, pageSize, offset: (page - 1) * pageSize };
}

/** Échappement HTML pour l'affichage des commentaires (§ 3.2 : texte brut échappé). */
export function escapeHtml(input: string): string {
  return input
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

/** Détection du type d'image par magic bytes — partagé entre user / journey / step. */
export function sniffImage(buf: Buffer): "png" | "jpg" | "gif" | "webp" | null {
  if (buf.subarray(0, 4).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47]))) return "png";
  if (buf.subarray(0, 3).equals(Buffer.from([0xff, 0xd8, 0xff]))) return "jpg";
  if (buf.subarray(0, 3).equals(Buffer.from([0x47, 0x49, 0x46]))) return "gif";
  if (buf.subarray(0, 4).toString("latin1") === "RIFF" && buf.subarray(8, 12).toString("latin1") === "WEBP") return "webp";
  return null;
}

/** Récupère l'ID utilisateur authentifié comme number (les entités utilisent number). */
export function authUserId(auth: AuthContext): number {
  const n = Number(auth.userId);
  if (!Number.isInteger(n)) throw new HttpError(401, "Invalid token");
  return n;
}
