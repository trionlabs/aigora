import type { RequestHandler } from './$types';
import { json } from '@sveltejs/kit';
import { createSession, clearSession, getSession } from '$lib/server/auth';
import { isRateLimited } from '$lib/server/rate-limit';
import { isValidAddress } from '$lib/validation';

/** POST: Create session (wallet signs a message, we verify and set cookie) */
export const POST: RequestHandler = async ({ request, cookies, getClientAddress }) => {
  if (isRateLimited(getClientAddress(), 10)) {
    return new Response('Rate limit exceeded', { status: 429 });
  }

  let body: any;
  try {
    body = await request.json();
  } catch {
    return new Response('Invalid JSON', { status: 400 });
  }

  const { address, signature, timestamp } = body;
  if (typeof address !== 'string' || !isValidAddress(address)) {
    return json({ ok: false, error: 'Invalid address format' }, { status: 400 });
  }
  if (typeof signature !== 'string' || !signature.startsWith('0x')) {
    return json({ ok: false, error: 'Invalid signature format' }, { status: 400 });
  }
  if (typeof timestamp !== 'number' || !Number.isFinite(timestamp)) {
    return json({ ok: false, error: 'Invalid timestamp' }, { status: 400 });
  }

  const result = await createSession(cookies, address, signature as `0x${string}`, timestamp);
  if (!result.ok) {
    return json({ ok: false, error: result.error }, { status: 401 });
  }

  return json({ ok: true });
};

/** GET: Check current session */
export const GET: RequestHandler = async ({ cookies }) => {
  const session = getSession(cookies);
  if (!session) {
    return json({ authenticated: false });
  }
  return json({ authenticated: true, address: session.address });
};

/** DELETE: Clear session (logout) */
export const DELETE: RequestHandler = async ({ cookies }) => {
  clearSession(cookies);
  return json({ ok: true });
};
