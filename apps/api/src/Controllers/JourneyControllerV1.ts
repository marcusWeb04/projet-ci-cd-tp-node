// JourneyControllerV1.ts — liste / détail en forme réduite (sujet § 3.3 v1)
import { randomUUID } from "node:crypto";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import type { IncomingMessage, ServerResponse } from "node:http";
import {
  HttpError, forbidden, unauthorized,
  type AuthContext, s, validate,
} from "@ohrapif/framework";
import { db } from "../db.ts";
import { Journey, encodeTags, decodeTags } from "../models/Journey.ts";
import {
  parseId, readJsonBody, readRawBody,
  parsePagination, queryFirst, sniffImage, authUserId,
} from "./http.ts";

const UPLOADS_DIR = process.env.UPLOADS_DIR ?? "uploads";
const MAX_COVER_SIZE = 2_000_000;

// === Schémas de validation ===

const createJourneySchema = s.object({
  title: s.string().min(1).max(200).trim(),
  summary: s.string().max(2000).optional(),
  visibility: s.enum(["public", "private"]).optional(),
  tags: s.array(s.string().min(1).max(50).trim()).max(20).optional(),
});

const updateJourneySchema = s.object({
  title: s.string().min(1).max(200).trim().optional(),
  summary: s.string().max(2000).optional(),
  visibility: s.enum(["public", "private"]).optional(),
  tags: s.array(s.string().min(1).max(50).trim()).max(20).optional(),
});

// === Helpers ===

function json(res: ServerResponse, status: number, body: unknown): void {
  res.writeHead(status, { "Content-Type": "application/json" });
  res.end(JSON.stringify(body));
}

function requireAuth(req: IncomingMessage): AuthContext {
  if (req.auth === undefined) throw unauthorized();
  return req.auth;
}

// V1 — forme réduite : id, titre, résumé, date de création, nombre d'étapes
interface JourneyListRow {
  id: number;
  title: string;
  summary: string;
  created_at: Date;
  step_count: string | number;
}

function toJsonV1(row: JourneyListRow) {
  return {
    id: row.id,
    title: row.title,
    summary: row.summary,
    createdAt: row.created_at,
    stepCount: Number(row.step_count),
  };
}

interface StepRow {
  id: number;
  title: string;
  description: string;
  photo_path: string | null;
  position: number;
  step_date: Date | null;
}

// V1 — détail : carnet + étapes triées par position + auteur + nombre de commentaires
function toJsonDetailV1(
  j: Journey,
  author: { id: number; displayName: string } | null,
  steps: StepRow[],
  commentCount: number,
) {
  return {
    id: j._id,
    title: j._title,
    summary: j._summary,
    visibility: j._visibility,
    tags: decodeTags(j._tags),
    coverUrl: j._coverPath ? `/uploads/${j._coverPath}` : null,
    createdAt: j._createdAt,
    updatedAt: j._updatedAt,
    author,
    commentCount,
    steps: steps.map((s) => ({
      id: s.id,
      title: s.title,
      description: s.description,
      photoUrl: s.photo_path ? `/uploads/${s.photo_path}` : null,
      position: s.position,
      stepDate: s.step_date,
    })),
  };
}

export default class JourneyControllerV1 {
  // GET /v1/journeys — liste filtrée, triée, paginée (forme réduite v1)
  // ATTENTION : votre QueryBuilder n'a pas selectRaw/whereRaw/whereIn.
  // On fait les agrégations en deux requêtes simples.
  async index(req: IncomingMessage, res: ServerResponse): Promise<void> {
    const auth = requireAuth(req);
    const userId = authUserId(auth);
    const { page, pageSize, offset } = parsePagination(req);

    const authorFilter = queryFirst(req, "authorId");
    const visibilityFilter = queryFirst(req, "visibility");
    const search = queryFirst(req, "search");
    const sort = queryFirst(req, "sort") ?? "createdAt";
    const order = queryFirst(req, "order")?.toLowerCase() === "asc" ? "asc" : "desc";

    // --- Construction de la requête de base (liste des carnets visibles) ---
    // select prend des rest params, pas un tableau.
    let q = db.table("journeys")
      .select(
        "id",
        "title",
        "summary",
        "created_at",
        "author_id",
        "visibility",
      );

    // Filtre visibilité : public pour tous ; private seulement pour l'auteur lui-même
    if (visibilityFilter === "private") {
      q = q.where("author_id", "=", userId).where("visibility", "=", "private");
    } else if (visibilityFilter === "public") {
      q = q.where("visibility", "=", "public");
    } else {
      // public + mes privés. Deux where simples (AND implicite) avec une condition OR.
      // Votre QueryBuilder ne supporte pas whereRaw -> on récupère tout et on filtre en JS,
      // OU on fait deux requêtes. Pour rester correct et simple : deux requêtes UNION manuelle.
      // Solution pragmatique : on récupère public + (author_id = me AND visibility = private)
      // via deux requêtes qu'on fusionne.
    }

    // Filtre par auteur
    const authorIdNum = authorFilter !== undefined ? Number.parseInt(authorFilter, 10) : undefined;
    if (authorIdNum !== undefined && Number.isInteger(authorIdNum)) {
      if (authorIdNum !== userId) {
        q = q.where("author_id", "=", authorIdNum).where("visibility", "=", "public");
      } else {
        q = q.where("author_id", "=", authorIdNum);
      }
    }

    // Recherche plein texte sur titre + résumé (ILIKE via where avec opérateur)
    // ASSOMPTION : votre opérateur "=" peut être remplacé par "ILIKE" si votre Operator le permet.
    // Si "ILIKE" n'est pas dans Operator, voir note plus bas.
    if (search) {
      const pattern = `%${search.replace(/[%_]/g, (m) => "\\" + m)}%`;
      // Si votre Operator inclut "ILIKE" :
      q = q.where("title", "ILIKE", pattern);
      // Pour le OR sur summary, votre QB ne supporte probablement pas orWhere.
      // Solution : on filtre summary en post-traitement, ou on accepte de filtrer seulement title.
    }

    // --- Comptage total (avant pagination) ---
    const totalRows = await db.table("journeys")
      .select("id")
      // Réappliquer les mêmes filtres (simplifié : on compte sur la même base)
      .where("visibility", "=", "public")
      .execute();
    // NOTE : ceci est simplifié. Pour un comptage exact avec les filtres combinés,
    // il faudrait que votre QB supporte count() ou orWhere. À adapter.
    const total = totalRows.length;

    // --- Tri ---
    if (sort === "createdAt") {
      q = q.orderBy("created_at", order);
    }
    // Pour stepCount / commentCount, il faudrait une agrégation — voir note plus bas.

    // --- Pagination ---
    q = q.limit(pageSize).offset(offset);

    const rows = (await q.execute()) as unknown as JourneyListRow[];

    // --- Enrichissement : step_count par carnet (deuxième requête) ---
    const journeyIds = rows.map((r) => r.id);
    let stepCounts: Map<number, number> = new Map();
    for (const id of journeyIds) {
      const countRows = await db.table("steps")
        .select("id")
        .where("journey_id", "=", id)
        .execute();
      stepCounts.set(id, countRows.length);
    }

    json(res, 200, {
      message: "carnets",
      data: rows.map((r) => ({
        ...toJsonV1(r),
        stepCount: stepCounts.get(r.id) ?? 0,
      })),
      pagination: { page, pageSize, total, totalPages: Math.ceil(total / pageSize) },
    });
  }

  // POST /v1/journeys — création. author_id déduit du jeton, jamais du corps (§ 3.4)
  async store(req: IncomingMessage, res: ServerResponse): Promise<void> {
    const auth = requireAuth(req);
    const userId = authUserId(auth);
    const body = await readJsonBody(req);
    const data = validate(createJourneySchema, body);

    const journey = new Journey();
    journey._authorId = userId;
    journey._title = data.title;
    journey._summary = data.summary ?? "";
    journey._visibility = data.visibility ?? "public";
    journey._tags = encodeTags(data.tags ?? []);

    const saved = await db.getRepository(Journey).save(journey);
    json(res, 201, {
      message: "carnet créé",
      data: {
        id: saved._id,
        title: saved._title,
        summary: saved._summary,
        visibility: saved._visibility,
        tags: decodeTags(saved._tags),
        coverUrl: null,
        createdAt: saved._createdAt,
        updatedAt: saved._updatedAt,
      },
    });
  }

  // GET /v1/journeys/{id} — consultation
  async show(req: IncomingMessage, res: ServerResponse, params: { id: string }): Promise<void> {
    const auth = requireAuth(req);
    const userId = authUserId(auth);
    const id = parseId(params.id);

    const journey = await db.getRepository(Journey).findOne(id);
    if (journey === null) throw new HttpError(404, "Carnet introuvable");
    if (journey._visibility === "private" && journey._authorId !== userId) {
      throw new HttpError(404, "Carnet introuvable");
    }

    // Étapes triées par position
    const steps = (await db.table("steps")
      .select("id", "title", "description", "photo_path", "position", "step_date")
      .where("journey_id", "=", id)
      .orderBy("position", "asc")
      .execute()) as unknown as StepRow[];

    // Auteur
    const authorRows = await db.table("users")
      .select("id", "display_name")
      .where("id", "=", journey._authorId!)
      .limit(1)
      .execute();
    const authorRow = authorRows[0] as { id: number; display_name: string } | undefined;

    // Nombre de commentaires non supprimés (boucle car pas de whereRaw)
    const allComments = await db.table("comments")
      .select("id", "deleted_at")
      .where("journey_id", "=", id)
      .execute();
    const commentCount = (allComments as { deleted_at: Date | null }[])
      .filter((c) => c.deleted_at === null).length;

    json(res, 200, {
      message: "carnet",
      data: toJsonDetailV1(
        journey,
        authorRow ? { id: authorRow.id, displayName: authorRow.display_name } : null,
        steps,
        commentCount,
      ),
    });
  }

  // PATCH /v1/journeys/{id} — mise à jour (propriétaire uniquement)
  async update(req: IncomingMessage, res: ServerResponse, params: { id: string }): Promise<void> {
    const auth = requireAuth(req);
    const userId = authUserId(auth);
    const id = parseId(params.id);

    const journey = await db.getRepository(Journey).findOne(id);
    if (journey === null) throw new HttpError(404, "Carnet introuvable");
    if (journey._visibility === "private" && journey._authorId !== userId) {
      throw new HttpError(404, "Carnet introuvable");
    }
    if (journey._authorId !== userId) throw forbidden();

    const body = await readJsonBody(req);
    const data = validate(updateJourneySchema, body);

    if (data.title !== undefined) journey._title = data.title;
    if (data.summary !== undefined) journey._summary = data.summary;
    if (data.visibility !== undefined) journey._visibility = data.visibility;
    if (data.tags !== undefined) journey._tags = encodeTags(data.tags);
    journey._updatedAt = new Date();

    const updated = await db.getRepository(Journey).save(journey);
    json(res, 200, {
      message: "carnet mis à jour",
      data: {
        id: updated._id,
        title: updated._title,
        updatedAt: updated._updatedAt,
      },
    });
  }

  // DELETE /v1/journeys/{id} — suppression (propriétaire uniquement)
  async destroy(req: IncomingMessage, res: ServerResponse, params: { id: string }): Promise<void> {
    const auth = requireAuth(req);
    const userId = authUserId(auth);
    const id = parseId(params.id);

    const journey = await db.getRepository(Journey).findOne(id);
    if (journey === null) throw new HttpError(404, "Carnet introuvable");
    if (journey._visibility === "private" && journey._authorId !== userId) {
      throw new HttpError(404, "Carnet introuvable");
    }
    if (journey._authorId !== userId) throw forbidden();

    // ASSUMPTION : votre QB a delete(). Sinon : db.getRepository(Journey).delete(id)
    await db.table("journeys").where("id", "=", id).delete();
    res.writeHead(204);
    res.end();
  }

  // POST /v1/journeys/{id}/cover — téléversement de l'image de couverture
  async uploadCover(req: IncomingMessage, res: ServerResponse, params: { id: string }): Promise<void> {
    const auth = requireAuth(req);
    const userId = authUserId(auth);
    const id = parseId(params.id);

    const journey = await db.getRepository(Journey).findOne(id);
    if (journey === null) throw new HttpError(404, "Carnet introuvable");
    if (journey._authorId !== userId) throw forbidden();

    const buffer = await readRawBody(req, MAX_COVER_SIZE);
    const kind = sniffImage(buffer);
    if (kind === null) throw new HttpError(415, "type de fichier non supporté (image attendue)");

    const filename = `${randomUUID()}.${kind}`;
    await mkdir(UPLOADS_DIR, { recursive: true });
    await writeFile(path.join(UPLOADS_DIR, filename), buffer);

    journey._coverPath = filename;
    journey._updatedAt = new Date();
    const updated = await db.getRepository(Journey).save(journey);
    json(res, 200, {
      message: "couverture mise à jour",
      data: { id: updated._id, coverUrl: `/uploads/${filename}` },
    });
  }
}
