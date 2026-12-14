import { Column, defineEntity, PrimaryGeneratedColumn } from "@ohrapif/framework";

export class Comment {
  _id?: number;
  _journeyId?: number;
  _authorId?: number;
  _content?: string;
  _createdAt?: Date;
  _updatedAt?: Date;
  _deletedAt?: Date | null;
}

defineEntity(Comment, "comments", {
  _id: PrimaryGeneratedColumn(),
  _journeyId: Column({ type: "integer" }),
  _authorId: Column({ type: "integer" }),
  _content: Column({ type: "text" }),
  _createdAt: Column({ type: "timestamptz", default: "now()" }),
  _updatedAt: Column({ type: "timestamptz", default: "now()" }),
  _deletedAt: Column({ type: "timestamptz", nullable: true }),
});
