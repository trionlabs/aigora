import { z } from "zod";
import { DataCollectionSpecSchema, type DataCollectionSpec } from "./data-collection";
import { ContentGenerationSpecSchema, type ContentGenerationSpec } from "./content-generation";
import { CodeReviewSpecSchema, type CodeReviewSpec } from "./code-review";
import { DeFiSpecSchema, type DeFiSpec } from "./defi";

export { DataCollectionSpecSchema, type DataCollectionSpec } from "./data-collection";
export { ContentGenerationSpecSchema, type ContentGenerationSpec } from "./content-generation";
export { CodeReviewSpecSchema, type CodeReviewSpec } from "./code-review";
export { DeFiSpecSchema, type DeFiSpec } from "./defi";

export type TaskSpecUnion =
  | DataCollectionSpec
  | ContentGenerationSpec
  | CodeReviewSpec
  | DeFiSpec;

export const TaskSpecSchema = z.discriminatedUnion("category", [
  DataCollectionSpecSchema,
  ContentGenerationSpecSchema,
  CodeReviewSpecSchema,
  DeFiSpecSchema,
]);

export function validateTaskSpec(data: unknown): TaskSpecUnion {
  return TaskSpecSchema.parse(data);
}
