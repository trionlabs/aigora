import type { RequestHandler } from './$types';
import { json, error } from '@sveltejs/kit';
import { runL1Checks } from '@aigora/sdk';
import { resolveTaskSpec } from '$lib/server/metadata';
import { guardSession } from '$lib/server/auth';
import { isRateLimited } from '$lib/server/rate-limit';
import type { WorkSubmission } from '@aigora/types';

const MAX_BODY_SIZE = 128 * 1024; // 128 KB

export const POST: RequestHandler = async ({ request, cookies, getClientAddress }) => {
  const auth = guardSession(cookies);
  if (auth instanceof Response) return auth;

  if (isRateLimited(getClientAddress(), 10)) {
    return new Response('Rate limit exceeded', { status: 429 });
  }

  // ── Body size limit ──
  const contentLength = Number(request.headers.get('content-length') || 0);
  if (contentLength > MAX_BODY_SIZE) {
    throw error(413, 'Payload too large');
  }

  let body: { taskId: number; specIPFS: string; submission: WorkSubmission | { text: string } };
  try {
    const text = await request.text();
    if (text.length > MAX_BODY_SIZE) throw error(413, 'Payload too large');
    body = JSON.parse(text);
  } catch (e: any) {
    if (e.status) throw e;
    throw error(400, 'Invalid JSON');
  }

  // ── Input validation ──
  if (!body.specIPFS || typeof body.specIPFS !== 'string') {
    throw error(400, 'specIPFS is required');
  }
  if (!body.specIPFS.startsWith('ipfs://')) {
    throw error(400, 'specIPFS must be an ipfs:// URI');
  }
  if (!body.submission) {
    throw error(400, 'submission is required');
  }

  const spec = await resolveTaskSpec(body.specIPFS);
  if (!spec?.checklist?.length) {
    return json({ results: [], weightedScore: 0 });
  }

  const results = runL1Checks(spec.checklist, body.submission);

  // Compute weighted score for L1 items only
  const l1Items = spec.checklist.filter(c => c.verification?.layer === 'L1_deterministic');
  const totalL1Weight = l1Items.reduce((s, c) => s + c.weight, 0);
  const weightedScore = totalL1Weight > 0
    ? results.reduce((s, r) => {
        const item = l1Items.find(c => c.id === r.checklistItemId);
        return s + (item ? r.score * item.weight : 0);
      }, 0) / totalL1Weight
    : 0;

  return json({
    results,
    weightedScore: Math.round(weightedScore * 100),
  });
};
