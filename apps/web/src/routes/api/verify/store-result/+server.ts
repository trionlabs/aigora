import { json, error } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { guardSession } from '$lib/server/auth';
import { supabaseAdmin } from '$lib/server/supabase.server';

const VALID_SOURCES = ['l1', 'l2', 'poster'] as const;
const VALID_DECISIONS = ['approve', 'revision', 'dispute'] as const;

/**
 * POST /api/verify/store-result
 * Persist a verification result to the verification_results table.
 *
 * Body: {
 *   task_id: number,
 *   source: 'l1' | 'l2' | 'poster',
 *   reviewer: string,
 *   revision_number: number,
 *   decision: 'approve' | 'revision' | 'dispute',
 *   items: object[],
 *   weighted_score: number,
 *   review_cid?: string,
 *   verification_hash?: string,
 * }
 */
export const POST: RequestHandler = async ({ request, cookies }) => {
  const auth = guardSession(cookies);
  if (auth instanceof Response) return auth;

  const sb = supabaseAdmin;
  if (!sb) throw error(503, 'Database not configured');

  let body: Record<string, unknown>;
  try {
    body = await request.json();
  } catch {
    throw error(400, 'Invalid JSON');
  }

  // ── Validation ──
  const { task_id, source, reviewer, revision_number, decision, items, weighted_score, review_cid, verification_hash } = body;

  if (typeof task_id !== 'number' || !Number.isFinite(task_id)) {
    throw error(400, 'task_id must be a number');
  }
  if (!VALID_SOURCES.includes(source as any)) {
    throw error(400, `source must be one of: ${VALID_SOURCES.join(', ')}`);
  }
  if (typeof reviewer !== 'string' || !reviewer) {
    throw error(400, 'reviewer is required');
  }
  if (typeof revision_number !== 'number' || !Number.isFinite(revision_number)) {
    throw error(400, 'revision_number must be a number');
  }
  if (!VALID_DECISIONS.includes(decision as any)) {
    throw error(400, `decision must be one of: ${VALID_DECISIONS.join(', ')}`);
  }
  if (!Array.isArray(items)) {
    throw error(400, 'items must be an array');
  }
  if (typeof weighted_score !== 'number' || !Number.isFinite(weighted_score)) {
    throw error(400, 'weighted_score must be a number');
  }

  // ── Upsert ──
  const row = {
    task_id,
    source: source as string,
    reviewer: (reviewer as string).toLowerCase(),
    revision_number,
    decision: decision as string,
    items,
    weighted_score,
    ...(typeof review_cid === 'string' ? { review_cid } : {}),
    ...(typeof verification_hash === 'string' ? { verification_hash } : {}),
  };

  const { data, error: dbError } = await sb
    .from('verification_results')
    .upsert(row, { onConflict: 'task_id,reviewer,revision_number,source' })
    .select()
    .single();

  if (dbError) {
    console.error('[verify/store-result] upsert failed:', dbError.message);
    throw error(500, 'Failed to store verification result');
  }

  return json(data);
};
