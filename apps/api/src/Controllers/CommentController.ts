// CommentController.ts — commentaires sur un carnet (sujet § 3.2 + § 3.4 suppression logique)
import type { IncomingMessage, ServerResponse } from "node:http";
import { HttpError, forbidden, unauthorized, s, validate, type AuthContext } from "@ohrapif/framework";
import { db } from "../db.ts";
import { Journey } from "../models/Journey.ts";
import { Comment } from "../models/Comment.ts";
import { parseId, readJsonBody, parsePagination, escapeHtml, authUserId } from "./http.ts";

function json(res: ServerResponse, status: number, body: unknown): void {
  res.writeHead(status, { "Content-Type": "application/json" });
  res.end(JSON.stringify(body));
}

function requireAuth(req: IncomingMessage): AuthContext {
  if (req.auth === undefined) throw unauthorized();
  return req.auth;
}

// Vérifie que le journey est accessible en lecture (public, ou propriétaire).
async function requireReadableJourney(journeyId: number, auth: AuthContext): Promise<Journey> {
  const userId = authUserId(auth);
  const journey = await db.getRepository(Journey).findOne(journeyId);
  if (journey === null) throw new HttpError(404, "Carnet introuvable");
  if (journey._visibility === "private" && journey._authorId !== userId) {
    throw new HttpError(404, "Carnet introuvable");
  }
  return journey;
}

const createCommentSchema = s.object({
  content: s.string().min(1).max(2000).trim(),
});

interface CommentRow {
  id: number;
  journey_id: number;
  author_id: number;
  content: string;
  created_at: Date;
  updated_at: Date;
  deleted_at: Date | null;
}

function commentToJson(c: Partial<CommentRow>, authorName: string | null) {
  return {
    id: c.id,
    journeyId: c.journey_id,
    author: { id: c.author_id, displayName: authorName },
    content: escapeHtml(c.content ?? ""),
    createdAt: c.created_at,
    updatedAt: c.updated_at,
  };
}

export default class CommentController {
  // GET /v1/journeys/{journeyId}/comments — liste paginée, du plus ancien au plus récent
  async index(req: IncomingMessage, res: ServerResponse, params: { journeyId: string }): Promise<void> {
    const auth = requireAuth(req);
    const journeyId = parseId(params.journeyId);
    await requireReadableJourney(journeyId, auth);

    const { page, pageSize, offset } = parsePagination(req);

    // Récupère tous les commentaires du carnet, puis filtre deleted_at en mémoire
    // (pas de whereRaw dans votre QB).
    const allRows = (await db.table("comments")
      .select("id", "journey_id", "author_id", "content", "created_at", "updated_at", "deleted_at")
      .where("journey_id", "=", journeyId)
      .orderBy("created_at", "asc")
      .execute()) as unknown as CommentRow[];

    const visible = allRows.filter((c) => c.deleted_at === null);
    const total = visible.length;

    // Pagination en mémoire
    const paged = visible.slice(offset, offset + pageSize);

    // Auteurs : un par un (pas de whereIn)
    const authorIds = Array.from(new Set(paged.map((c) => c.author_id)));
    const authorNames: Map<number, string> = new Map();
    for (const aid of authorIds) {
      const uRows = await db.table("users")
        .select("id", "display_name")
        .where("id", "=", aid)
        .limit(1)
        .execute();
      const u = uRows[0] as { id: number; display_name: string } | undefined;
      if (u) authorNames.set(u.id, u.display_name);
    }

    json(res, 200, {
      message: "commentaires",
      data: paged.map((c) => commentToJson(c, authorNames.get(c.author_id) ?? "Inconnu")),
      pagination: { page, pageSize, total, totalPages: Math.ceil(total / pageSize) },
    });
  }

  // POST /v1/journeys/{journeyId}/comments — création (sur un carnet accessible en lecture)
  async store(req: IncomingMessage, res: ServerResponse, params: { journeyId: string }): Promise<void> {
    const auth = requireAuth(req);
    const userId = authUserId(auth);
    const journeyId = parseId(params.journeyId);
    await requireReadableJourney(journeyId, auth);

    const body = await readJsonBody(req);
    const data = validate(createCommentSchema, body);

    const comment = new Comment();
    comment._journeyId = journeyId;
    comment._authorId = userId; // déduit du jeton, jamais du corps (§ 3.4)
    comment._content = data.content;

    const saved = await db.getRepository(Comment).save(comment);

    // Récupère le displayName de l'auteur pour la réponse
    const authorRows = await db.table("users")
      .select("display_name")
      .where("id", "=", userId)
      .limit(1)
      .execute();
    const author = authorRows[0] as { display_name: string } | undefined;

    json(res, 201, {
      message: "commentaire créé",
      data: commentToJson(saved as unknown as Partial<CommentRow>, author?.display_name ?? "Inconnu"),
    });
  }

  // DELETE /v1/journeys/{journeyId}/comments/{commentId} — suppression logique (§ 3.4)
  // Autorisé : l'auteur du commentaire OU le propriétaire du carnet.
  async destroy(req: IncomingMessage, res: ServerResponse, params: { journeyId: string; commentId: string }): Promise<void> {
    const auth = requireAuth(req);
    const userId = authUserId(auth);
    const journeyId = parseId(params.journeyId);
    const commentId = parseId(params.commentId);

    const journey = await db.getRepository(Journey).findOne(journeyId);
    if (journey === null) throw new HttpError(404, "Carnet introuvable");
    if (journey._visibility === "private" && journey._authorId !== userId) {
      throw new HttpError(404, "Carnet introuvable");
    }

    const comment = await db.getRepository(Comment).findOne(commentId);
    if (comment === null || comment._journeyId !== journeyId) {
      throw new HttpError(404, "Commentaire introuvable");
    }

    const isCommentAuthor = comment._authorId === userId;
    const isJourneyOwner = journey._authorId === userId;
    if (!isCommentAuthor && !isJourneyOwner) throw forbidden();

    // Suppression logique : on pose deleted_at, on ne supprime pas la ligne.
    comment._deletedAt = new Date();
    await db.getRepository(Comment).save(comment);

    res.writeHead(204);
    res.end();
  }
}
