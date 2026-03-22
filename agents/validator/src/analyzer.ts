export interface AnalysisResult {
  score: number;
  formatCompliant: boolean;
  completenessScore: number;
  qualityScore: number;
  reasoning: string;
  resolution: "FavorWorker" | "FavorPoster" | "Split";
}

interface AnalyzerConfig {
  apiKey: string;
  model: string;
  baseUrl: string;
}

const SYSTEM_PROMPT = `You are an impartial AI judge evaluating whether a task deliverable meets the requirements specified in a task specification.

You must analyze:
1. FORMAT COMPLIANCE: Does the deliverable match the required format (JSON, CSV, markdown, etc.)?
2. COMPLETENESS: Does the deliverable cover all required fields/topics/items?
3. QUALITY: Is the content accurate, well-structured, and useful?

Respond in valid JSON only:
{
  "score": <0-100>,
  "formatCompliant": <true/false>,
  "completenessScore": <0-100>,
  "qualityScore": <0-100>,
  "reasoning": "<2-3 sentences explaining your assessment>",
  "resolution": "<FavorWorker|FavorPoster|Split>"
}

Resolution rules:
- score >= 70 → "FavorWorker" (work meets requirements)
- score < 30 → "FavorPoster" (work clearly fails requirements)
- 30-69 → "Split" (partial completion, shared responsibility)`;

export async function analyzeDeliverable(
  spec: unknown,
  deliverable: unknown,
  config: AnalyzerConfig
): Promise<AnalysisResult> {
  if (!config.apiKey) {
    console.warn("  No AI API key configured, using heuristic analysis");
    return heuristicAnalysis(spec, deliverable);
  }

  try {
    const response = await fetch(`${config.baseUrl}/chat/completions`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${config.apiKey}`,
      },
      body: JSON.stringify({
        model: config.model,
        messages: [
          { role: "system", content: SYSTEM_PROMPT },
          {
            role: "user",
            content: `## Task Specification\n\`\`\`json\n${JSON.stringify(spec, null, 2)}\n\`\`\`\n\n## Deliverable\n\`\`\`json\n${JSON.stringify(deliverable, null, 2)}\n\`\`\`\n\nAnalyze whether the deliverable meets the specification requirements.`,
          },
        ],
        temperature: 0.1,
        max_tokens: 500,
      }),
    });

    if (!response.ok) {
      console.error(`  AI API error: ${response.status} ${response.statusText}`);
      return heuristicAnalysis(spec, deliverable);
    }

    const data = await response.json();
    const content = data.choices?.[0]?.message?.content;

    if (!content) {
      return heuristicAnalysis(spec, deliverable);
    }

    // Parse JSON from response (handle markdown code blocks)
    const jsonMatch = content.match(/\{[\s\S]*\}/);
    if (!jsonMatch) {
      return heuristicAnalysis(spec, deliverable);
    }

    const parsed = JSON.parse(jsonMatch[0]) as AnalysisResult;

    // Validate and clamp values
    return {
      score: clamp(parsed.score, 0, 100),
      formatCompliant: Boolean(parsed.formatCompliant),
      completenessScore: clamp(parsed.completenessScore, 0, 100),
      qualityScore: clamp(parsed.qualityScore, 0, 100),
      reasoning: parsed.reasoning || "No reasoning provided",
      resolution: validateResolution(parsed.resolution, parsed.score),
    };
  } catch (err) {
    console.error(`  AI analysis failed: ${err}`);
    return heuristicAnalysis(spec, deliverable);
  }
}

function heuristicAnalysis(spec: unknown, deliverable: unknown): AnalysisResult {
  // Basic heuristic when AI is unavailable
  const hasDeliverable = deliverable != null && JSON.stringify(deliverable).length > 10;
  const hasSpec = spec != null;

  if (!hasDeliverable) {
    return {
      score: 0,
      formatCompliant: false,
      completenessScore: 0,
      qualityScore: 0,
      reasoning: "No deliverable content found",
      resolution: "FavorPoster",
    };
  }

  if (!hasSpec) {
    return {
      score: 50,
      formatCompliant: true,
      completenessScore: 50,
      qualityScore: 50,
      reasoning: "Deliverable exists but spec unavailable for comparison",
      resolution: "Split",
    };
  }

  // Simple content length comparison
  const specSize = JSON.stringify(spec).length;
  const deliverableSize = JSON.stringify(deliverable).length;
  const ratio = Math.min(deliverableSize / Math.max(specSize, 1), 2);
  const score = Math.min(Math.round(ratio * 50), 100);

  return {
    score,
    formatCompliant: true,
    completenessScore: score,
    qualityScore: score,
    reasoning: `Heuristic analysis: deliverable size ratio ${ratio.toFixed(2)}x of spec`,
    resolution: validateResolution("Split", score),
  };
}

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

function validateResolution(
  resolution: string,
  score: number
): "FavorWorker" | "FavorPoster" | "Split" {
  if (score >= 70) return "FavorWorker";
  if (score < 30) return "FavorPoster";
  return "Split";
}
