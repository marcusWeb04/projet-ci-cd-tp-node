// Journey.ts — entité Journey (sujet § 3.2)
// tags stockés en TEXT séparé par des virgules (ColumnType ne supporte pas text[]).
import { Column, defineEntity, PrimaryGeneratedColumn } from "@ohrapif/framework";

export class Journey {
  _id?: number;
  _authorId?: number;
  _title?: string;
  _summary?: string;
  _coverPath?: string | null;
  _visibility?: "public" | "private";
  _tags?: string; // CSV : "tag1,tag2,tag3" — utiliser encodeTags/decodeTags
  _createdAt?: Date;
  _updatedAt?: Date;
}

defineEntity(Journey, "journeys", {
  _id: PrimaryGeneratedColumn(),
  _authorId: Column({ type: "integer" }),
  _title: Column({ type: "text" }),
  _summary: Column({ type: "text", default: "''" }),
  _coverPath: Column({ type: "text", nullable: true }),
  _visibility: Column({ type: "text", default: "'public'" }),
  _tags: Column({ type: "text", default: "''" }),
  _createdAt: Column({ type: "timestamptz", default: "now()" }),
  _updatedAt: Column({ type: "timestamptz", default: "now()" }),
});

/** Encode un tableau de tags en CSV. Les tags ne peuvent pas contenir de virgule. */
export function encodeTags(tags: string[]): string {
  // Filtrer les vides et les virgules (sécurité : pas de séparateur dans un tag).
  return tags
    .map((t) => t.trim())
    .filter((t) => t.length > 0 && !t.includes(","))
    .join(",");
}

/** Décode un CSV en tableau de tags. */
export function decodeTags(csv: string | undefined | null): string[] {
  if (!csv) return [];
  return csv.split(",").map((t) => t.trim()).filter((t) => t.length > 0);
}
