import type { RequestHandler } from './$types';
import { json, error } from '@sveltejs/kit';
import { resolveTaskSpec } from '$lib/server/metadata';
import { guardSession } from '$lib/server/auth';
import { isRateLimited } from '$lib/server/rate-limit';
import { env } from '$env/dynamic/private';

const MAX_BODY_SIZE = 128 * 1024; // 128 KB

// ── Prompt builder ──

function buildL2Prompt(criterion: string, aiPrompt: string, content: string) {
  return [
    {
      role: 'system' as const,
      content: `You are a strict quality reviewer for task submissions. Evaluate the submitted work against the given criterion.

Respond ONLY with a JSON object (no markdown fences, no extra text):
{"score": <0.0-1.0>, "reasoning": "<1-2 sentence justification>"}

score guidelines:
- 1.0 = fully meets the criterion
- 0.7+ = acceptable with minor gaps
- 0.4-0.6 = partially meets, significant gaps
- 0.0-0.3 = does not meet the criterion`,
    },
    {
      role: 'user' as const,
      content: `Criterion: ${criterion}

Evaluation instruction: ${aiPrompt}

--- Submitted work ---
${content}`,
    },
  ];
}

// ── AI response parser ──

function parseAIResponse(text: string): { score: number; reasoning: string } {
  // Try JSON parse (strip markdown fences if present)
  try {
    const cleaned = text.replace(/```json\n?|\n?```/g, '').trim();
    const obj = JSON.parse(cleaned);
    const score = Math.max(0, Math.min(1, Number(obj.score ?? 0)));
    return { score, reasoning: String(obj.reasoning ?? obj.reason ?? '') };
  } catch {
    // fallthrough
  }

  // Fallback: extract a number that looks like a score
  const match = text.match(/(\d+(?:\.\d+)?)\s*(?:\/\s*(?:1\.0|1|100|10))?/);
  if (match) {
    let score = parseFloat(match[1]);
    if (score > 1) score = score / 100; // normalize 0-100 → 0-1
    return { score: Math.max(0, Math.min(1, score)), reasoning: text.slice(0, 200) };
  }

  return { score: 0, reasoning: 'Could not parse AI response' };
}

// ── OpenRouter call ──

async function callAI(
  apiKey: string,
  model: string,
  messages: Array<{ role: string; content: string }>,
): Promise<{ score: number; reasoning: string }> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 30_000);

  try {
    const res = await fetch('https://openrouter.ai/api/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model,
        messages,
        temperature: 0.1,
        max_tokens: 200,
      }),
      signal: controller.signal,
    });

    if (!res.ok) throw new Error(`AI API error: ${res.status}`);

    const data = await res.json();
    const text = data.choices?.[0]?.message?.content ?? '';
    return parseAIResponse(text);
  } finally {
    clearTimeout(timer);
  }
}

// ── Route handler ──

export const POST: RequestHandler = async ({ request, cookies, getClientAddress }) => {
  const auth = guardSession(cookies);
  if (auth instanceof Response) return auth;

  if (isRateLimited(getClientAddress(), 3)) {
    return new Response('Rate limit exceeded', { status: 429 });
  }

  // Body size limit
  const contentLength = Number(request.headers.get('content-length') || 0);
  if (contentLength > MAX_BODY_SIZE) {
    throw error(413, 'Payload too large');
  }

  let body: { taskId: number; specIPFS: string; submission: any };
  try {
    const text = await request.text();
    if (text.length > MAX_BODY_SIZE) throw error(413, 'Payload too large');
    body = JSON.parse(text);
  } catch (e: any) {
    if (e.status) throw e;
    throw error(400, 'Invalid JSON');
  }

  // Input validation
  if (!body.specIPFS || typeof body.specIPFS !== 'string') {
    throw error(400, 'specIPFS is required');
  }
  if (!body.specIPFS.startsWith('ipfs://')) {
    throw error(400, 'specIPFS must be an ipfs:// URI');
  }
  if (!body.submission) {
    throw error(400, 'submission is required');
  }

  const apiKey = env.OPENROUTER_API_KEY;
  if (!apiKey) throw error(503, 'AI service not configured');

  const spec = await resolveTaskSpec(body.specIPFS);
  if (!spec?.checklist?.length) {
    return json({ results: [], weightedScore: 0 });
  }

  // Filter to L2 items only
  const l2Items = spec.checklist.filter(
    (item: any) => item.verification?.layer === 'L2_ai_review' && item.verification?.aiPrompt,
  );
  if (l2Items.length === 0) {
    return json({ results: [], weightedScore: 0 });
  }

  // Resolve submission content text
  let content = '';
  if (body.submission?.deliverables) {
    content = body.submission.deliverables
      .map((d: any) => `## ${d.title}\n${d.content}`)
      .join('\n\n');
  } else if (body.submission?.text) {
    content = body.submission.text;
  } else {
    content =
      typeof body.submission === 'string'
        ? body.submission
        : JSON.stringify(body.submission);
  }
  content = content.slice(0, 30_000); // Cap content length

  const model = env.OPENROUTER_MODEL || 'qwen/qwen3-235b-a22b-2507';
  const results: Array<{
    checklistItemId: string;
    criterion: string;
    score: number;
    passed: boolean;
    reasoning: string;
    model: string;
  }> = [];

  for (const item of l2Items) {
    try {
      const prompt = buildL2Prompt(item.criterion, item.verification!.aiPrompt!, content);
      const aiResult = await callAI(apiKey, model, prompt);
      const score = aiResult.score;
      const passed = score >= (item.passThreshold ?? 0.7);
      results.push({
        checklistItemId: item.id,
        criterion: item.criterion,
        score,
        passed,
        reasoning: aiResult.reasoning,
        model,
      });
    } catch (e: any) {
      results.push({
        checklistItemId: item.id,
        criterion: item.criterion,
        score: 0,
        passed: false,
        reasoning: `AI review failed: ${e.message}`,
        model,
      });
    }
  }

  // Compute weighted score
  let totalWeight = 0;
  let weightedSum = 0;
  for (const r of results) {
    const item = l2Items.find((i: any) => i.id === r.checklistItemId);
    const w = item?.weight ?? 1;
    weightedSum += r.score * w;
    totalWeight += w;
  }
  const weightedScore = totalWeight > 0 ? Math.round((weightedSum / totalWeight) * 100) : 0;

  return json({ results, weightedScore });
};
