import type { ChecklistItem, RuleItem } from "@aigora/types";

function id(): string {
  return crypto.randomUUID();
}

export const defaultChecklists: Record<string, ChecklistItem[]> = {
  DataCollection: [
    {
      id: id(),
      criterion: "Dataset contains the required number of records",
      severity: "must",
      type: "postcondition",
      bdd: {
        given: "A data collection task with a specified quantity",
        when: "Worker submits the deliverable",
        then: "Record count meets or exceeds the requested quantity",
      },
      verification: {
        layer: "L1_deterministic",
        automatedCheck: { type: "count", config: { field: "rows", operator: "gte" } },
      },
      weight: 0.3,
      passThreshold: 1.0,
    },
    {
      id: id(),
      criterion: "All required fields are present and non-null",
      severity: "must",
      type: "postcondition",
      bdd: {
        given: "A data collection task with specified fields",
        when: "Worker submits the deliverable",
        then: "Every record contains all required fields with non-null values",
      },
      verification: {
        layer: "L1_deterministic",
        automatedCheck: { type: "schema", config: { checkNulls: true } },
      },
      weight: 0.3,
      passThreshold: 1.0,
    },
    {
      id: id(),
      criterion: "Data accuracy meets quality threshold",
      severity: "should",
      type: "postcondition",
      verification: {
        layer: "L2_ai_review",
        aiPrompt: "Sample 10% of records and verify accuracy against the source URLs. Report accuracy as a percentage.",
      },
      weight: 0.4,
      passThreshold: 0.8,
    },
  ],
  ContentGeneration: [
    {
      id: id(),
      criterion: "Content meets the required word count range",
      severity: "must",
      type: "postcondition",
      bdd: {
        given: "A content generation task with min/max word count",
        when: "Worker submits the deliverable",
        then: "Word count is within the specified range",
      },
      verification: {
        layer: "L1_deterministic",
        automatedCheck: { type: "count", config: { field: "words", operator: "between" } },
      },
      weight: 0.2,
      passThreshold: 1.0,
    },
    {
      id: id(),
      criterion: "Content is in the requested format",
      severity: "must",
      type: "postcondition",
      bdd: {
        given: "A content task requesting a specific format",
        when: "Worker submits the deliverable",
        then: "Output is valid in the requested format (markdown, html, etc.)",
      },
      verification: {
        layer: "L1_deterministic",
        automatedCheck: { type: "format", config: {} },
      },
      weight: 0.1,
      passThreshold: 1.0,
    },
    {
      id: id(),
      criterion: "Content is relevant, coherent, and matches the requested style",
      severity: "should",
      type: "postcondition",
      verification: {
        layer: "L2_ai_review",
        aiPrompt: "Evaluate the content for relevance to the prompt, coherence, and adherence to the requested style. Score 0-100.",
      },
      weight: 0.4,
      passThreshold: 0.7,
    },
    {
      id: id(),
      criterion: "Content is original and free of plagiarism",
      severity: "must",
      type: "invariant",
      verification: {
        layer: "L2_ai_review",
        aiPrompt: "Check if the content appears to be original. Flag any sections that seem copied verbatim from common sources.",
      },
      weight: 0.3,
      passThreshold: 0.9,
    },
  ],
  CodeReview: [
    {
      id: id(),
      criterion: "Review covers all files in the specified scope",
      severity: "must",
      type: "postcondition",
      bdd: {
        given: "A code review task with specified file scope",
        when: "Worker submits the review",
        then: "Every file in scope is addressed in the review",
      },
      verification: {
        layer: "L1_deterministic",
        automatedCheck: { type: "schema", config: { checkFilesCovered: true } },
      },
      weight: 0.25,
      passThreshold: 1.0,
    },
    {
      id: id(),
      criterion: "Review addresses all requested standards",
      severity: "should",
      type: "postcondition",
      verification: {
        layer: "L2_ai_review",
        aiPrompt: "Verify the review covers each requested standard (security, performance, best-practices, testing, documentation). Score completeness.",
      },
      weight: 0.35,
      passThreshold: 0.8,
    },
    {
      id: id(),
      criterion: "Review output is in the requested format",
      severity: "must",
      type: "postcondition",
      bdd: {
        given: "A code review task with a specified output format",
        when: "Worker submits the review",
        then: "Output matches the requested format (structured-report, inline-comments, or summary)",
      },
      verification: {
        layer: "L1_deterministic",
        automatedCheck: { type: "format", config: {} },
      },
      weight: 0.15,
      passThreshold: 1.0,
    },
    {
      id: id(),
      criterion: "Findings are actionable with specific code references",
      severity: "should",
      type: "postcondition",
      verification: {
        layer: "L3_poster_review",
      },
      weight: 0.25,
      passThreshold: 0.7,
    },
  ],
  DeFi: [
    {
      id: id(),
      criterion: "Transaction executed within risk limits",
      severity: "must",
      type: "postcondition",
      bdd: {
        given: "A DeFi task with specified risk limits",
        when: "Worker submits the execution report",
        then: "Actual slippage is within maxSlippage and gas is within maxGas",
      },
      verification: {
        layer: "L1_deterministic",
        automatedCheck: { type: "threshold", config: { fields: ["slippage", "gas"] } },
      },
      weight: 0.4,
      passThreshold: 1.0,
    },
    {
      id: id(),
      criterion: "Execution report includes transaction hash and on-chain proof",
      severity: "must",
      type: "postcondition",
      bdd: {
        given: "A DeFi execution task",
        when: "Worker submits the report",
        then: "Report contains a valid transaction hash verifiable on-chain",
      },
      verification: {
        layer: "L1_deterministic",
        automatedCheck: { type: "regex", config: { pattern: "^0x[a-fA-F0-9]{64}$", field: "txHash" } },
      },
      weight: 0.3,
      passThreshold: 1.0,
    },
    {
      id: id(),
      criterion: "Risk analysis is thorough and accurate",
      severity: "should",
      type: "postcondition",
      verification: {
        layer: "L2_ai_review",
        aiPrompt: "Evaluate the risk analysis for completeness and accuracy. Check if all relevant risks (impermanent loss, smart contract risk, oracle risk) are addressed.",
      },
      weight: 0.3,
      passThreshold: 0.7,
    },
  ],
};

export const defaultRules: Record<string, RuleItem[]> = {
  DataCollection: [
    { id: id(), rule: "Only use publicly accessible data sources", severity: "must" },
    { id: id(), rule: "Include source URL for each record where applicable", severity: "should" },
    { id: id(), rule: "Data must be collected within the last 24 hours of submission", severity: "should" },
  ],
  ContentGeneration: [
    { id: id(), rule: "Content must be original, not copied from existing sources", severity: "must" },
    { id: id(), rule: "Follow the specified language and tone", severity: "must" },
    { id: id(), rule: "Include relevant examples or references where appropriate", severity: "nice-to-have" },
  ],
  CodeReview: [
    { id: id(), rule: "Do not modify the repository, only review", severity: "must" },
    { id: id(), rule: "Prioritize security findings over style suggestions", severity: "should" },
    { id: id(), rule: "Include severity rating for each finding", severity: "should" },
  ],
  DeFi: [
    { id: id(), rule: "Never exceed the specified risk limits under any circumstances", severity: "must" },
    { id: id(), rule: "Use only audited and verified smart contracts", severity: "must" },
    { id: id(), rule: "Provide gas optimization suggestions in the report", severity: "nice-to-have" },
  ],
};
