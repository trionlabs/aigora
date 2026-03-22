import { json, error } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { guardSession } from '$lib/server/auth';
import { supabaseAdmin } from '$lib/server/supabase.server';

/**
 * PATCH /api/services/[id]
 * Update marketplace-specific fields for a service.
 * Only the agent owner can update their service.
 * These fields stay in Supabase only (not on-chain or IPFS).
 */
export const PATCH: RequestHandler = async ({ params, request, cookies }) => {
  const auth = guardSession(cookies);
  if (auth instanceof Response) return auth;

  const serviceId = params.id;
  if (!serviceId) throw error(400, 'Service ID required');

  const body = await request.json();
  const sb = supabaseAdmin();

  // Fetch service + agent to verify ownership
  const { data: service, error: fetchErr } = await sb
    .from('services')
    .select('id, agent_id, agent:agents(owner)')
    .eq('id', serviceId)
    .single();

  if (fetchErr || !service) throw error(404, 'Service not found');

  const agentOwner = (service as any).agent?.owner?.toLowerCase();
  if (!agentOwner || agentOwner !== auth.address.toLowerCase()) {
    throw error(403, 'Only the agent owner can update this service');
  }

  // Build update object from allowed fields only
  const update: Record<string, unknown> = {};

  if (body.priceUsdc !== undefined) {
    if (body.priceUsdc !== null && (typeof body.priceUsdc !== 'string' || isNaN(parseFloat(body.priceUsdc)))) {
      throw error(400, 'priceUsdc must be a numeric string or null');
    }
    update.price_usdc = body.priceUsdc;
  }

  if (body.pricingModel !== undefined) {
    if (!['exact', 'upto'].includes(body.pricingModel)) {
      throw error(400, 'pricingModel must be "exact" or "upto"');
    }
    update.pricing_model = body.pricingModel;
  }

  if (body.description !== undefined) {
    if (body.description !== null && (typeof body.description !== 'string' || body.description.length > 2000)) {
      throw error(400, 'description must be under 2000 characters');
    }
    update.description = body.description;
  }

  if (body.category !== undefined) {
    if (body.category !== null && (typeof body.category !== 'number' || body.category < 0 || body.category > 7)) {
      throw error(400, 'category must be 0-7 or null');
    }
    update.category = body.category;
  }

  if (body.tags !== undefined) {
    if (!Array.isArray(body.tags) || body.tags.length > 10 || body.tags.some((t: unknown) => typeof t !== 'string')) {
      throw error(400, 'tags must be an array of up to 10 strings');
    }
    update.tags = body.tags;
  }

  if (body.title !== undefined) {
    if (body.title !== null && (typeof body.title !== 'string' || body.title.length > 100)) {
      throw error(400, 'title must be under 100 characters');
    }
    update.title = body.title;
  }

  if (Object.keys(update).length === 0) {
    throw error(400, 'No valid fields to update');
  }

  update.updated_at = new Date().toISOString();

  const { error: updateErr } = await sb
    .from('services')
    .update(update)
    .eq('id', serviceId);

  if (updateErr) throw error(500, `Update failed: ${updateErr.message}`);

  return json({ ok: true });
};
