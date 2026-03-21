import { z } from "zod";

export const CodeReviewSpecSchema = z.object({
  category: z.literal("CodeReview"),
  repositoryURL: z.string().url(),
  commitHash: z.string().length(40).optional(),
  scope: z.array(z.string()),
  standards: z.array(z.enum(["security", "performance", "best-practices", "testing", "documentation"])),
  outputFormat: z.enum(["structured-report", "inline-comments", "summary"]),
});

export type CodeReviewSpec = z.infer<typeof CodeReviewSpecSchema>;
