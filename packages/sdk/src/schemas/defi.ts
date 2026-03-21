import { z } from "zod";

export const DeFiSpecSchema = z.object({
  category: z.literal("DeFi"),
  protocol: z.string(),
  action: z.string(),
  parameters: z.record(z.string(), z.unknown()),
  riskLimits: z.object({
    maxSlippage: z.number().min(0).max(1),
    maxGas: z.string().optional(),
  }),
  reportFormat: z.enum(["json", "markdown"]),
});

export type DeFiSpec = z.infer<typeof DeFiSpecSchema>;
