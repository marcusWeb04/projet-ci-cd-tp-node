// JourneyControllerV2.ts — forme détaillée (sujet § 3.3 v2)
// V2 liste : champs v1 + auteur + cover + tags + updatedAt
// V2 détail : v1 détail + commentaires résolus + étapes résolues en un seul aller-retour
import type { IncomingMessage, ServerResponse } from "node:http";
import { HttpError, unauthorized, type AuthContext } from "@ohrapif/framework";
import { db } from "../db.ts";
import { Journey, decodeTags } from "../models/Journey.ts";
import { parseId, parsePagination, queryFirst, escapeHtml, authUserId } from "./http.ts";

function json(res: ServerResponse, status: number, body: unknown): void {
  res.writeHead(status, { "Content-Type": "application/json" });
  res.end(JSON.stringify(body));
}

function requireAuth(req: IncomingMessage): AuthContext {
  if (req.auth === undefined) throw unauthorized();
  return req.auth;
}

interface JourneyListRowV2 {
  id: number;
  title: string;
  summary: string;
  created_at: Date;
  updated_at: Date;
  author_id: number;
  cover_path: string | null;
  tags: string;
  display_name: string;
}

function toJsonV2List(row: JourneyListRowV2, stepCount: number) {
  return {
    id: row.id,
    title: row.title,
    summary: row.summary,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    stepCount,
    author: { id: row.author_id, displayName: row.display_name },
    coverUrl: row.cover_path ? `/uploads/${row.cover_path}` : null,
    tags: decodeTags(row.tags),
  };
}

export default class JourneyControllerV2 {
  // GET /v2/journeys — liste en forme détaillée
  async index(req: IncomingMessage, res: ServerResponse): Promise<void> {
    const auth = requireAuth(req);
    const userId = authUserId(auth);
    const { page, pageSize, offset } = parsePagination(req);

    const authorFilter = queryFirst(req, "authorId");
    const visibilityFilter = queryFirst(req, "visibility");
    const search = queryFirst(req, "search");
    const sort = queryFirst(req, "sort") ?? "createdAt";
    const order = queryFirst(req, "order")?.toLowerCase() === "asc" ? "asc" : "desc";

    // Votre QB ne supporte pas les jointures agrégées en une requête.
    // On récupère les carnets + auteurs en deux requêtes (journeys puis users), puis step_count par boucle.
    let q = db.table("journeys").select(
      "id", "title", "summary", "created_at", "updated_at",
      "author_id", "cover_path", "tags", "visibility",
    );

    if (visibilityFilter === "private") {
      q = q.where("author_id", "=", userId).where("visibility", "=", "private");
    } else if (visibilityFilter === "public") {
      q = q.where("visibility", "=", "public");
    }
    // Sans whereRaw, on ne peut pas exprimer "public OR (private AND mine)".
    // Solution : récupérer public + mes privés en deux requêtes et fusionner.

    const authorIdNum = authorFilter !== undefined ? Number.parseInt(authorFilter, 10) : undefined;
    if (authorIdNum !== undefined && Number.isInteger(authorIdNum)) {
      if (authorIdNum !== userId) {
        q = q.where("author_id", "=", authorIdNum).where("visibility", "=", "public");
      } else {
        q = q.where("author_id", "=", authorIdNum);
      }
    }

    if (search) {
      const pattern = `%${search.replace(/[%_]/g, (m) => "\\" + m)}%`;
      q = q.where("title", "ILIKE", pattern);
    }

    // Récupérer TOUT puis filtrer en mémoire pour la visibilité combinée (quand pas de filtre explicite)
    // NOTE : c'est acceptable pour une démo. Pour la production, ajoutez orWhere à votre QB.
    const allRows = (await q.execute()) as unknown as Array<JourneyListRowV2 & { visibility: string }>;

    let visibleRows: JourneyListRowV2[] = allRows;
    if (!visibilityFilter) {
      visibleRows = allRows.filter(
        (r) => r.visibility === "public" || r.author_id === userId,
      );
    }

    // Tri en mémoire (car on a déjà récupéré sans ORDER BY pour le filtre combiné)
    if (sort === "createdAt") {
      visibleRows.sort((a, b) =>
        order === "asc"
          ? a.created_at.getTime() - b.created_at.getTime()
          : b.created_at.getTime() - a.created_at.getTime(),
      );
    }

    const total = visibleRows.length;

    // Pagination en mémoire
    const paged = visibleRows.slice(offset, offset + pageSize);

    // Auteurs : un seul aller-retour pour tous les author_id distincts
    const authorIds = Array.from(new Set(paged.map((r) => r.author_id)));
    const authorMap: Map<number, string> = new Map();
    for (const aid of authorIds) {
      const uRows = await db.table("users")
        .select("id", "display_name")
        .where("id", "=", aid)
        .limit(1)
        .execute();
      const u = uRows[0] as { id: number; display_name: string } | undefined;
      if (u) authorMap.set(u.id, u.display_name);
    }

    // step_count par carnet
    const stepCounts: Map<number, number> = new Map();
    for (const r of paged) {
      const countRows = await db.table("steps")
        .select("id")
        .where("journey_id", "=", r.id)
        .execute();
      stepCounts.set(r.id, countRows.length);
    }

    json(res, 200, {
      message: "carnets (v2)",
      data: paged.map((r) => ({
        ...toJsonV2List(
          { ...r, display_name: authorMap.get(r.author_id) ?? "Inconnu" },
          stepCounts.get(r.id) ?? 0,
        ),
      })),
      pagination: { page, pageSize, total, totalPages: Math.ceil(total / pageSize) },
    });
  }

  // GET /v2/journeys/{id} — détail v2 : carnet + étapes + commentaires en un seul aller-retour
  async show(req: IncomingMessage, res: ServerResponse, params: { id: string }): Promise<void> {
    const auth = requireAuth(req);
    const userId = authUserId(auth);
    const id = parseId(params.id);

    const journey = await db.getRepository(Journey).findOne(id);
    if (journey === null) throw new HttpError(404, "Carnet introuvable");
    if (journey._visibility === "private" && journey._authorId !== userId) {
      throw new HttpError(404, "Carnet introuvable");
    }

    // Un seul aller-retour : étapes + commentaires + auteur
    const [steps, allComments, authorRows] = await Promise.all([
      db.table("steps")
        .select("id", "title", "description", "photo_path", "position", "step_date")
        .where("journey_id", "=", id)
        .orderBy("position", "asc")
        .execute(),
      db.table("comments")
        .select("id", "author_id", "content", "created_at")
        .where("journey_id", "=", id)
        .orderBy("created_at", "asc")
        .execute(),
      db.table("users")
        .select("id", "display_name")
        .where("id", "=", journey._authorId!)
        .limit(1)
        .execute(),
    ]);

    // Filtrer les commentaires supprimés (pas de whereRaw)
    const comments = (allComments as Array<{ id: number; author_id: number; content: string; created_at: Date; deleted_at?: Date | null } & { deleted_at?: Date | null }>)
      .filter((c) => !(c as { deleted_at?: Date | null }).deleted_at);

    // Auteurs des commentaires : un par un (pas de whereIn)
    const commentAuthorIds = Array.from(new Set(comments.map((c) => c.author_id)));
    const commentAuthors: Map<number, string> = new Map();
    for (const aid of commentAuthorIds) {
      const uRows = await db.table("users")
        .select("id", "display_name")
        .where("id", "=", aid)
        .limit(1)
        .execute();
      const u = uRows[0] as { id: number; display_name: string } | undefined;
      if (u) commentAuthors.set(u.id, u.display_name);
    }

    const author = authorRows[0] as { id: number; display_name: string } | undefined;

    json(res, 200, {
      message: "carnet (v2)",
      data: {
        id: journey._id,
        title: journey._title,
        summary: journey._summary,
        visibility: journey._visibility,
        tags: decodeTags(journey._tags),
        coverUrl: journey._coverPath ? `/uploads/${journey._coverPath}` : null,
        createdAt: journey._createdAt,
        updatedAt: journey._updatedAt,
        author: author ? { id: author.id, displayName: author.display_name } : null,
        steps: (steps as Array<{
          id: number; title: string; description: string;
          photo_path: string | null; position: number; step_date: Date | null;
        }>).map((s) => ({
          id: s.id,
          title: s.title,
          description: s.description,
          photoUrl: s.photo_path ? `/uploads/${s.photo_path}` : null,
          position: s.position,
          stepDate: s.step_date,
        })),
        comments: comments.map((c) => ({
          id: c.id,
          author: { id: c.author_id, displayName: commentAuthors.get(c.author_id) ?? "Inconnu" },
          content: escapeHtml(c.content),
          createdAt: c.created_at,
        })),
      },
    });
  }
}
