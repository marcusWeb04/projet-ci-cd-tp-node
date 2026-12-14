// StepController.ts — étapes d'un carnet (sujet § 3.2)
import { randomUUID } from "node:crypto";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import type { IncomingMessage, ServerResponse } from "node:http";
import { HttpError, forbidden, unauthorized, s, validate, type AuthContext } from "@ohrapif/framework";
import { db } from "../db.ts";
import { Journey } from "../models/Journey.ts";
import { Step } from "../models/Step.ts";
import { parseId, readJsonBody, readRawBody, sniffImage, authUserId } from "./http.ts";

const UPLOADS_DIR = process.env.UPLOADS_DIR ?? "uploads";
const MAX_PHOTO_SIZE = 2_000_000;

function json(res: ServerResponse, status: number, body: unknown): void {
  res.writeHead(status, { "Content-Type": "application/json" });
  res.end(JSON.stringify(body));
}

function requireAuth(req: IncomingMessage): AuthContext {
  if (req.auth === undefined) throw unauthorized();
  return req.auth;
}

// Vérifie que le journey existe ET appartient à l'utilisateur.
async function requireOwnedJourney(journeyId: number, auth: AuthContext): Promise<Journey> {
  const userId = authUserId(auth);
  const journey = await db.getRepository(Journey).findOne(journeyId);
  if (journey === null) throw new HttpError(404, "Carnet introuvable");
  if (journey._visibility === "private" && journey._authorId !== userId) {
    throw new HttpError(404, "Carnet introuvable");
  }
  if (journey._authorId !== userId) throw forbidden();
  return journey;
}

const createStepSchema = s.object({
  title: s.string().min(1).max(200).trim(),
  description: s.string().max(5000).optional(),
  position: s.integer().min(1).optional(),
  stepDate: s.string().pattern(/^\d{4}-\d{2}-\d{2}$/).optional(),
});

const updateStepSchema = s.object({
  title: s.string().min(1).max(200).trim().optional(),
  description: s.string().max(5000).optional(),
  stepDate: s.string().pattern(/^\d{4}-\d{2}-\d{2}$/).optional(),
});

const moveStepSchema = s.object({
  position: s.integer().min(1),
});

interface StepRow {
  id: number;
  journey_id: number;
  title: string;
  description: string;
  photo_path: string | null;
  position: number;
  step_date: Date | null;
  created_at: Date;
  updated_at: Date;
}

function stepToJson(s: Partial<StepRow>) {
  return {
    id: s.id,
    journeyId: s.journey_id,
    title: s.title,
    description: s.description,
    photoUrl: s.photo_path ? `/uploads/${s.photo_path}` : null,
    position: s.position,
    stepDate: s.step_date,
    createdAt: s.created_at,
    updatedAt: s.updated_at,
  };
}

export default class StepController {
  // POST /v1/journeys/{journeyId}/steps — ajout d'une étape (propriétaire du carnet)
  async store(req: IncomingMessage, res: ServerResponse, params: { journeyId: string }): Promise<void> {
    const auth = requireAuth(req);
    const journeyId = parseId(params.journeyId);
    await requireOwnedJourney(journeyId, auth);

    const body = await readJsonBody(req);
    const data = validate(createStepSchema, body);

    // Position : si non fournie, on place à la fin
    let position = data.position;
    if (position === undefined) {
      const existing = (await db.table("steps")
        .select("position")
        .where("journey_id", "=", journeyId)
        .orderBy("position", "desc")
        .limit(1)
        .execute()) as { position: number }[];
      position = existing.length > 0 ? existing[0]!.position + 1 : 1;
    } else {
      // Décale les étapes existantes >= position : on les récupère et les update une par une
      const toShift = (await db.table("steps")
        .select("id", "position")
        .where("journey_id", "=", journeyId)
        .orderBy("position", "desc")
        .execute()) as { id: number; position: number }[];
      for (const s of toShift) {
        if (s.position >= position) {
          db.table("steps").where("id", "=", s.id).update({ position: s.position + 1 });
        }
      }
    }

    const step = new Step();
    step._journeyId = journeyId;
    step._title = data.title;
    step._description = data.description ?? "";
    step._position = position;
    step._stepDate = data.stepDate ? new Date(data.stepDate) : null;

    const saved = await db.getRepository(Step).save(step);
    json(res, 201, { message: "étape créée", data: stepToJson(saved as unknown as Partial<StepRow>) });
  }

  // PATCH /v1/journeys/{journeyId}/steps/{stepId} — mise à jour (propriétaire du carnet)
  async update(req: IncomingMessage, res: ServerResponse, params: { journeyId: string; stepId: string }): Promise<void> {
    const auth = requireAuth(req);
    const journeyId = parseId(params.journeyId);
    const stepId = parseId(params.stepId);
    await requireOwnedJourney(journeyId, auth);

    const step = await db.getRepository(Step).findOne(stepId);
    if (step === null || step._journeyId !== journeyId) {
      throw new HttpError(404, "Étape introuvable");
    }

    const body = await readJsonBody(req);
    const data = validate(updateStepSchema, body);

    if (data.title !== undefined) step._title = data.title;
    if (data.description !== undefined) step._description = data.description;
    if (data.stepDate !== undefined) step._stepDate = new Date(data.stepDate);
    step._updatedAt = new Date();

    const updated = await db.getRepository(Step).save(step);
    json(res, 200, { message: "étape mise à jour", data: stepToJson(updated as unknown as Partial<StepRow>) });
  }

  // PATCH /v1/journeys/{journeyId}/steps/{stepId}/position — déplacement (réordonnancement)
  async move(req: IncomingMessage, res: ServerResponse, params: { journeyId: string; stepId: string }): Promise<void> {
    const auth = requireAuth(req);
    const journeyId = parseId(params.journeyId);
    const stepId = parseId(params.stepId);
    await requireOwnedJourney(journeyId, auth);

    const body = await readJsonBody(req);
    const { position: newPosition } = validate(moveStepSchema, body);

    // Toutes les étapes du carnet, triées par position courante
    const steps = (await db.table("steps")
      .select("id", "position")
      .where("journey_id", "=", journeyId)
      .orderBy("position", "asc")
      .execute()) as { id: number; position: number }[];

    const target = steps.find((s) => s.id === stepId);
    if (target === undefined) throw new HttpError(404, "Étape introuvable");
    if (newPosition > steps.length) {
      throw new HttpError(400, `position doit être entre 1 et ${steps.length}`);
    }

    // Réordonnancement : retirer la cible, réinsérer à la nouvelle position, renuméroter 1..N
    const reordered = steps.filter((s) => s.id !== stepId);
    reordered.splice(newPosition - 1, 0, target);

    // Pas de transaction dans votre QB ? On update une par une (suffisant pour démo).
    // Si vous avez db.transaction, remplacez par :
    //   await db.transaction(async (tx) => { for (...) await tx.table("steps")... });
    for (let i = 0; i < reordered.length; i++) {
      await db.table("steps")
        .where("id", "=", reordered[i]!.id)
        .update({ position: i + 1 });
    }

    json(res, 200, { message: "étape déplacée", data: { id: stepId, newPosition } });
  }

  // DELETE /v1/journeys/{journeyId}/steps/{stepId} — suppression (réindexe les positions)
  async destroy(req: IncomingMessage, res: ServerResponse, params: { journeyId: string; stepId: string }): Promise<void> {
    const auth = requireAuth(req);
    const journeyId = parseId(params.journeyId);
    const stepId = parseId(params.stepId);
    await requireOwnedJourney(journeyId, auth);

    const step = await db.getRepository(Step).findOne(stepId);
    if (step === null || step._journeyId !== journeyId) {
      throw new HttpError(404, "Étape introuvable");
    }

    db.table("steps").where("id", "=", stepId).delete();

    // Réindexe les positions restantes (1..N contiguës)
    const remaining = (await db.table("steps")
      .select("id")
      .where("journey_id", "=", journeyId)
      .orderBy("position", "asc")
      .execute()) as { id: number }[];

    for (let i = 0; i < remaining.length; i++) {
      db.table("steps")
        .where("id", "=", remaining[i]!.id)
        .update({ position: i + 1 });
    }

    res.writeHead(204);
    res.end();
  }

  // POST /v1/journeys/{journeyId}/steps/{stepId}/photo — téléversement de la photo
  async uploadPhoto(req: IncomingMessage, res: ServerResponse, params: { journeyId: string; stepId: string }): Promise<void> {
    const auth = requireAuth(req);
    const journeyId = parseId(params.journeyId);
    const stepId = parseId(params.stepId);
    await requireOwnedJourney(journeyId, auth);

    const step = await db.getRepository(Step).findOne(stepId);
    if (step === null || step._journeyId !== journeyId) {
      throw new HttpError(404, "Étape introuvable");
    }

    const buffer = await readRawBody(req, MAX_PHOTO_SIZE);
    const kind = sniffImage(buffer);
    if (kind === null) throw new HttpError(415, "type de fichier non supporté (image attendue)");

    const filename = `${randomUUID()}.${kind}`;
    await mkdir(UPLOADS_DIR, { recursive: true });
    await writeFile(path.join(UPLOADS_DIR, filename), buffer);

    step._photoPath = filename;
    step._updatedAt = new Date();
    const updated = await db.getRepository(Step).save(step);
    json(res, 200, { message: "photo mise à jour", data: stepToJson(updated as unknown as Partial<StepRow>) });
  }
}
