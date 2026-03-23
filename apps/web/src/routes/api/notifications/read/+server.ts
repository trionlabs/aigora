import { json, error } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { guardSession } from '$lib/server/auth';
import { supabaseAdmin } from '$lib/server/supabase.server';
import { isRateLimited } from '$lib/server/rate-limit';

/**
 * POST /api/notifications/read
 * Mark notifications as read. Uses supabaseAdmin to bypass RLS
 * (anon client has no JWT so RLS denies notification updates).
 *
 * Body: { id: string } — mark single notification
 *   or: { all: true } — mark all for this wallet
 */
export const POST: RequestHandler = async ({ request, cookies, getClientAddress }) => {
  const auth = guardSession(cookies);
  if (auth instanceof Response) return auth;

  if (isRateLimited(getClientAddress(), 30)) {
    throw error(429, 'Rate limit exceeded');
  }

  const sb = supabaseAdmin;
  if (!sb) return json({ ok: true });

  const body = await request.json().catch(() => ({}));
  const now = new Date().toISOString();

  if (body.id && typeof body.id === 'string') {
    // Mark single notification — only if it belongs to this wallet
    const { error: updateErr } = await sb
      .from('notifications')
      .update({ read_at: now })
      .eq('id', body.id)
      .eq('wallet', auth.address.toLowerCase())
      .is('read_at', null);

    if (updateErr) {
      console.error('[notifications] mark read failed:', updateErr.message);
    }
  } else if (body.all === true) {
    // Mark all unread for this wallet
    const { error: updateErr } = await sb
      .from('notifications')
      .update({ read_at: now })
      .eq('wallet', auth.address.toLowerCase())
      .is('read_at', null);

    if (updateErr) {
      console.error('[notifications] mark all read failed:', updateErr.message);
    }
  } else {
    throw error(400, 'Provide { id } or { all: true }');
  }

  return json({ ok: true });
};
