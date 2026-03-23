/**
 * L2 AI Review Verification Engine
 *
 * Evaluates work deliverables against checklist items using AI.
 * Each ChecklistItem with layer='L2_ai_review' is evaluated using
 * its aiPrompt against the submission content.
 *
 * Design: SDK-first — agents import and run with their own AI key.
 */

import type {
  ChecklistItem,
  L2CheckResult,
  WorkSubmission,
} from '@aigora/types';

// ── Configuration ───────────────────────────────────────────────

export interface L2Options {
  apiKey: string;
  model?: string;
  baseUrl?: string;        // defaults to OpenRouter
  timeout?: number;         // ms per item, defaults 30_000
  maxContentLength?: number; // chars, defaults 30_000
}

const DEFAULT_MODEL = 'qwen/qwen3-235b-a22b-2507';
const DEFAULT_BASE_URL = 'https://openrouter.ai/api/v1/chat/completions';
const DEFAULT_TIMEOUT = 30_000;
const DEFAULT_MAX_CONTENT = 30_000;

// ── Main API ────────────────────────────────────────────────────

/**
 * Run L2 AI review checks on a work submission.
 *
 * @param checklist - Full checklist from task spec (filters to L2 items internally)
 * @param submission - Worker's submitted work (structured or plain text)
 * @param options - AI provider configuration (API key, model, etc.)
 * @returns Array of per-item L2 check results
 */
export async function runL2Checks(
  checklist: ChecklistItem[],
  submission: WorkSubmission | { text: string },
  options: L2Options,
): Promise<L2CheckResult[]> {
  const l2Items = checklist.filter(
    item => item.verification?.layer === 'L2_ai_review' && item.verification.aiPrompt,
  );

  if (l2Items.length === 0) return [];

  const content = resolveContentText(submission, options.maxContentLength ?? DEFAULT_MAX_CONTENT);

  // Run L2 checks sequentially (avoid rate limits)
  const results: L2CheckResult[] = [];
  for (const item of l2Items) {
    try {
      const result = await evaluateItem(item, content, options);
      results.push(result);
    } catch (e) {
      results.push({
        checklistItemId: item.id,
        criterion: item.criterion,
        score: 0,
        passed: false,
        reasoning: `L2 check failed: ${(e as Error).message}`,
        model: options.model ?? DEFAULT_MODEL,
      });
    }
  }

  return results;
}

// ── AI Evaluation ───────────────────────────────────────────────

async function evaluateItem(
  item: ChecklistItem,
  content: string,
  options: L2Options,
): Promise<L2CheckResult> {
  const model = options.model ?? DEFAULT_MODEL;
  const baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
  const timeout = options.timeout ?? DEFAULT_TIMEOUT;

  const systemPrompt =
    'You are a verification engine evaluating work against quality criteria.\n' +
    'Respond ONLY with valid JSON: {"score": <0.0-1.0>, "reasoning": "<1-2 sentences>"}';

  const userPrompt =
    `## Criterion\n${item.criterion}\n\n` +
    `## Evaluation Instructions\n${item.verification.aiPrompt}\n\n` +
    `## Deliverable Content\n${content}\n\n` +
    'Evaluate the deliverable against the criterion. Score 0.0 (completely fails) to 1.0 (perfectly meets).';

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeout);

  try {
    const response = await fetch(baseUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${options.apiKey}`,
      },
      body: JSON.stringify({
        model,
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: userPrompt },
        ],
        temperature: 0.1,
        max_tokens: 256,
      }),
      signal: controller.signal,
    });

    if (!response.ok) {
      throw new Error(`AI API returned ${response.status}: ${response.statusText}`);
    }

    const data = await response.json();
    const raw = data.choices?.[0]?.message?.content ?? '';

    const { score, reasoning } = parseAIResponse(raw);

    return {
      checklistItemId: item.id,
      criterion: item.criterion,
      score,
      passed: score >= item.passThreshold,
      reasoning,
      model,
    };
  } finally {
    clearTimeout(timer);
  }
}

// ── Response Parsing ────────────────────────────────────────────

function parseAIResponse(raw: string): { score: number; reasoning: string } {
  // Try JSON parse first
  try {
    const json = JSON.parse(raw);
    if (typeof json.score === 'number' && typeof json.reasoning === 'string') {
      return {
        score: Math.max(0, Math.min(1, json.score)),
        reasoning: json.reasoning,
      };
    }
  } catch {
    // Fall through to extraction
  }

  // Try extracting JSON from markdown code blocks or partial text
  const jsonMatch = raw.match(/\{[\s\S]*?"score"\s*:\s*([\d.]+)[\s\S]*?"reasoning"\s*:\s*"([^"]*)"[\s\S]*?\}/);
  if (jsonMatch) {
    return {
      score: Math.max(0, Math.min(1, parseFloat(jsonMatch[1]))),
      reasoning: jsonMatch[2],
    };
  }

  // Last resort: try to extract any number as the score
  const numMatch = raw.match(/(0\.\d+|1\.0|[01])/);
  if (numMatch) {
    return {
      score: Math.max(0, Math.min(1, parseFloat(numMatch[1]))),
      reasoning: raw.slice(0, 200).trim(),
    };
  }

  throw new Error(`Could not parse AI response: ${raw.slice(0, 200)}`);
}

// ── Content Resolution ──────────────────────────────────────────

function resolveContentText(
  submission: WorkSubmission | { text: string },
  maxLength: number,
): string {
  let text = '';
  if ('deliverables' in submission && Array.isArray(submission.deliverables)) {
    text = submission.deliverables.map(d =>
      `## ${d.title}\n${d.content}`
    ).join('\n\n');
  } else if ('text' in submission) {
    text = submission.text;
  }
  return text.slice(0, maxLength);
}
