import { z } from "zod";

export const ContentGenerationSpecSchema = z.object({
  category: z.literal("ContentGeneration"),
  prompt: z.string().min(10),
  format: z.enum(["markdown", "html", "plaintext", "json"]),
  wordCount: z.object({
    min: z.number().positive(),
    max: z.number().positive(),
  }),
  style: z.string(),
  examples: z.array(z.string()).optional(),
  language: z.string().default("en"),
});

export type ContentGenerationSpec = z.infer<typeof ContentGenerationSpecSchema>;
