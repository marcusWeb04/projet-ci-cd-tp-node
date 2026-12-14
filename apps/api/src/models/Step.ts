import { Column, defineEntity, PrimaryGeneratedColumn } from "@ohrapif/framework";

export class Step {
  _id?: number;
  _journeyId?: number;
  _title?: string;
  _description?: string;
  _photoPath?: string | null;
  _position?: number;
  _stepDate?: Date | null;
  _createdAt?: Date;
  _updatedAt?: Date;
}

defineEntity(Step, "steps", {
  _id: PrimaryGeneratedColumn(),
  _journeyId: Column({ type: "integer" }),
  _title: Column({ type: "text" }),
  _description: Column({ type: "text", default: "''" }),
  _photoPath: Column({ type: "text", nullable: true }),
  _position: Column({ type: "integer" }),
  _stepDate: Column({ type: "date", nullable: true }),
  _createdAt: Column({ type: "timestamptz", default: "now()" }),
  _updatedAt: Column({ type: "timestamptz", default: "now()" }),
});
