import { json, error } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { supabaseAdmin } from '$lib/server/supabase.server';
import { guardSession } from '$lib/server/auth';
import { isRateLimited } from '$lib/server/rate-limit';
import { CAIP2_NETWORK, USDC_ADDRESS } from '$lib/network';
import { verifyPaymentOnChain } from '$lib/server/x402-verify';

/**
 * POST /api/services/[id]/log
 * Beacon endpoint — records a service call after it happens.
 * Client reports the outcome; trigger auto-updates call_count/total_earned.
 */
export const POST: RequestHandler = async ({ params, request, cookies, getClientAddress }) => {
  const auth = guardSession(cookies);
  if (auth instanceof Response) return auth;

  if (isRateLimited(getClientAddress(), 30)) {
    throw error(429, 'Rate limit exceeded');
  }

  const serviceId = params.id;
  if (!serviceId) throw error(400, 'Service ID required');

  const sb = supabaseAdmin;
  if (!sb) return json({ ok: true }); // dev mode — silently accept

  // Validate service exists
  const { data: service } = await sb
    .from('services')
    .select('id, endpoint_url, price_usdc, agent_id, agent:agents(wallet)')
    .eq('id', serviceId)
    .maybeSingle();

  if (!service) throw error(404, 'Service not found');

  const payee = (service as any).agent?.wallet?.toLowerCase();
  if (!payee) {
    console.error('[x402-log] no payee wallet for service', serviceId);
    return json({ ok: true }); // can't record without payee
  }

  const body = await request.json().catch(() => ({}));
  const success = body.success === true;
  const paymentReceipt = typeof body.paymentReceipt === 'string' ? body.paymentReceipt : null;

  // Derive amount from service's declared price — never trust client-supplied amounts.
  // price_usdc is stored as NUMERIC(18,6) in dollars; amount_raw is in micro-USDC (6 decimals).
  const declaredPrice = Number(service.price_usdc) || 0;
  const amountRaw = paymentReceipt && declaredPrice > 0
    ? Math.round(declaredPrice * 1_000_000)
    : 0;

  // Insert payment record — trg_x402_settlement trigger handles call_count/total_earned
  const { data: inserted, error: insertErr } = await sb.from('x402_payments').insert({
    service_id: serviceId,
    endpoint: service.endpoint_url,
    payer: auth.address.toLowerCase(),
    payee,
    amount_raw: amountRaw,
    asset: 'USDC',
    network: CAIP2_NETWORK,
    status: success && amountRaw > 0 ? 1 : 0, // 1=settled (paid), 0=pending (free/failed)
    settled_at: success && amountRaw > 0 ? new Date().toISOString() : null,
    request_data: paymentReceipt ? { receipt: paymentReceipt } : null,
  }).select('id').single();

  if (insertErr) {
    console.error('[x402-log] insert failed:', insertErr.message, { serviceId, payer: auth.address });
  }

  // Non-blocking: verify payment on-chain and populate tx_hash if found
  if (inserted?.id && amountRaw > 0) {
    verifyPaymentOnChain({
      payer: auth.address.toLowerCase(),
      payee,
      amountRaw: BigInt(amountRaw),
      usdcAddress: USDC_ADDRESS,
    }).then(async (result) => {
      if (result.verified && result.txHash) {
        await sb
          .from('x402_payments')
          .update({ tx_hash: result.txHash })
          .eq('id', inserted.id);
        console.log('[x402-verify] Verified payment', inserted.id, result.txHash);
      }
    }).catch(() => { /* non-blocking — silent fail */ });
  }

  return json({ ok: true });
};
