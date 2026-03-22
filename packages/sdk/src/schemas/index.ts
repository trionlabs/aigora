import { z } from "zod";
import { DataCollectionSpecSchema, type DataCollectionSpec } from "./data-collection";
import { ContentGenerationSpecSchema, type ContentGenerationSpec } from "./content-generation";
import { CodeReviewSpecSchema, type CodeReviewSpec } from "./code-review";
import { DeFiSpecSchema, type DeFiSpec } from "./defi";
import {
  ChecklistArraySchema,
  RulesArraySchema,
  ChecklistItemSchema,
  RuleItemSchema,
  BDDCriteriaSchema,
  AutomatedCheckSchema,
  VerificationConfigSchema,
} from "./checklist";

export { DataCollectionSpecSchema, type DataCollectionSpec } from "./data-collection";
export { ContentGenerationSpecSchema, type ContentGenerationSpec } from "./content-generation";
export { CodeReviewSpecSchema, type CodeReviewSpec } from "./code-review";
export { DeFiSpecSchema, type DeFiSpec } from "./defi";
export {
  ChecklistItemSchema,
  RuleItemSchema,
  ChecklistArraySchema,
  RulesArraySchema,
  BDDCriteriaSchema,
  AutomatedCheckSchema,
  VerificationConfigSchema,
  type ChecklistItem,
  type RuleItem,
  type BDDCriteria,
  type AutomatedCheck,
  type VerificationConfig,
} from "./checklist";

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

// Enhanced task spec schema — wraps any category spec with checklist + rules
export const EnhancedTaskSpecSchema = z.object({
  category: z.enum(["DataCollection", "ContentGeneration", "CodeReview", "DeFi"]),
  description: z.string().min(10, "Description must be at least 10 characters"),
  requirements: z.record(z.string(), z.unknown()),
  qualityCriteria: z.record(z.string(), z.number()),
  sampleOutput: z.string().optional(),
  checklist: ChecklistArraySchema,
  rules: RulesArraySchema,
  generatedBy: z.enum(["human", "ai-assisted"]),
  aiConversationCID: z.string().optional(),
});

export type EnhancedTaskSpec = z.infer<typeof EnhancedTaskSpecSchema>;

export function validateTaskSpec(data: unknown): TaskSpecUnion {
  return TaskSpecSchema.parse(data);
}

export function validateEnhancedTaskSpec(data: unknown): EnhancedTaskSpec {
  return EnhancedTaskSpecSchema.parse(data);
}
