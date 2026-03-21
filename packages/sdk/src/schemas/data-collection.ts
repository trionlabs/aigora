import { z } from "zod";

export const DataCollectionSpecSchema = z.object({
  category: z.literal("DataCollection"),
  sources: z.array(z.string().url()),
  format: z.enum(["json", "csv", "xml"]),
  fields: z.array(z.string()),
  quantity: z.number().positive(),
  qualityCriteria: z.object({
    completeness: z.number().min(0).max(1),
    accuracy: z.number().min(0).max(1),
  }),
  sampleOutput: z.string().optional(),
});

export type DataCollectionSpec = z.infer<typeof DataCollectionSpecSchema>;
