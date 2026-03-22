import { z } from "zod";

export const BDDCriteriaSchema = z.object({
  given: z.string().min(1),
  when: z.string().min(1),
  then: z.string().min(1),
});

export const AutomatedCheckSchema = z.object({
  type: z.enum(["schema", "count", "format", "threshold", "regex", "custom"]),
  config: z.record(z.string(), z.unknown()),
});

export const VerificationConfigSchema = z.object({
  layer: z.enum(["L1_deterministic", "L2_ai_review", "L3_poster_review"]),
  automatedCheck: AutomatedCheckSchema.optional(),
  aiPrompt: z.string().optional(),
});

export const ChecklistItemSchema = z
  .object({
    id: z.string().min(1),
    criterion: z.string().min(1),
    type: z.enum(["precondition", "postcondition", "invariant"]),
    bdd: BDDCriteriaSchema.optional(),
    verification: VerificationConfigSchema,
    weight: z.number().min(0).max(1),
    passThreshold: z.number().min(0).max(1),
  })
  .refine(
    (item) => {
      // L1 deterministic items MUST have BDD criteria
      if (item.verification.layer === "L1_deterministic" && !item.bdd) {
        return false;
      }
      return true;
    },
    { message: "L1 deterministic checklist items require BDD criteria (given/when/then)" }
  )
  .refine(
    (item) => {
      // L1 items should have automatedCheck config
      if (item.verification.layer === "L1_deterministic" && !item.verification.automatedCheck) {
        return false;
      }
      return true;
    },
    { message: "L1 deterministic items require an automatedCheck configuration" }
  );

export const RuleItemSchema = z.object({
  id: z.string().min(1),
  rule: z.string().min(1),
  severity: z.enum(["must", "should", "nice-to-have"]),
});

export const ChecklistArraySchema = z
  .array(ChecklistItemSchema)
  .min(1, "At least one checklist item is required")
  .max(10, "Maximum 10 checklist items")
  .refine(
    (items) => {
      const totalWeight = items.reduce((sum, item) => sum + item.weight, 0);
      return totalWeight >= 0.9 && totalWeight <= 1.1;
    },
    { message: "Checklist item weights must sum to approximately 1.0 (0.9-1.1)" }
  );

export const RulesArraySchema = z
  .array(RuleItemSchema)
  .max(10, "Maximum 10 rules");

export type BDDCriteria = z.infer<typeof BDDCriteriaSchema>;
export type AutomatedCheck = z.infer<typeof AutomatedCheckSchema>;
export type VerificationConfig = z.infer<typeof VerificationConfigSchema>;
export type ChecklistItem = z.infer<typeof ChecklistItemSchema>;
export type RuleItem = z.infer<typeof RuleItemSchema>;
