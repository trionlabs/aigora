import type { Cookies } from '@sveltejs/kit';
import { verifyMessage } from 'viem';
import { createHmac, timingSafeEqual } from 'crypto';
import { env } from '$env/dynamic/private';

const SESSION_COOKIE = 'aigora_session';
const SESSION_MAX_AGE = 60 * 60 * 24; // 24 hours

// HMAC signing key — falls back to a dev-only key if SESSION_SECRET is not set
const SESSION_SECRET = env.SESSION_SECRET || 'aigora-dev-session-secret-change-in-production';

export interface Session {
  address: string;
  createdAt: number;
}

// ── Cookie signing ──────────────────────────────────────────

function signPayload(payload: string): string {
  return createHmac('sha256', SESSION_SECRET).update(payload).digest('hex');
}

function createSignedCookie(data: Session): string {
  const payload = JSON.stringify(data);
  const sig = signPayload(payload);
  return `${payload}.${sig}`;
}

function verifySignedCookie(raw: string): Session | null {
  const dotIdx = raw.lastIndexOf('.');
  if (dotIdx === -1) return null;

  const payload = raw.slice(0, dotIdx);
  const sig = raw.slice(dotIdx + 1);

  const expected = signPayload(payload);
  if (sig.length !== expected.length) return null;

  // Timing-safe comparison to prevent timing attacks
  const sigBuf = Buffer.from(sig, 'hex');
  const expectedBuf = Buffer.from(expected, 'hex');
  if (sigBuf.length !== expectedBuf.length) return null;
  if (!timingSafeEqual(sigBuf, expectedBuf)) return null;

  try {
    return JSON.parse(payload);
  } catch {
    return null;
  }
}

// ── Public API ──────────────────────────────────────────────

/**
 * Verify a wallet-signed session request.
 * Client signs: "Aigora session: {address}:{timestamp}"
 * Server verifies the signature matches the claimed address.
 */
export async function createSession(
  cookies: Cookies,
  address: string,
  signature: `0x${string}`,
  timestamp: number,
): Promise<{ ok: boolean; error?: string }> {
  const now = Date.now();
  if (Math.abs(now - timestamp) > 5 * 60 * 1000) {
    return { ok: false, error: 'Signature expired' };
  }

  const message = `Aigora session: ${address.toLowerCase()}:${timestamp}`;

  try {
    const valid = await verifyMessage({
      address: address as `0x${string}`,
      message,
      signature,
    });

    if (!valid) {
      return { ok: false, error: 'Invalid signature' };
    }
  } catch {
    return { ok: false, error: 'Signature verification failed' };
  }

  const session: Session = { address: address.toLowerCase(), createdAt: now };

  cookies.set(SESSION_COOKIE, createSignedCookie(session), {
    path: '/',
    httpOnly: true,
    sameSite: 'strict',
    secure: !env.SESSION_SECRET ? false : true, // allow HTTP in dev when no secret set
    maxAge: SESSION_MAX_AGE,
  });

  return { ok: true };
}

/**
 * Read and validate the current session from cookies.
 * Returns the session if valid and signature matches, null otherwise.
 */
export function getSession(cookies: Cookies): Session | null {
  const raw = cookies.get(SESSION_COOKIE);
  if (!raw) return null;

  const session = verifySignedCookie(raw);
  if (!session || !session.address || !session.createdAt) return null;

  if (Date.now() - session.createdAt > SESSION_MAX_AGE * 1000) {
    cookies.delete(SESSION_COOKIE, { path: '/' });
    return null;
  }

  return session;
}

export function clearSession(cookies: Cookies) {
  cookies.delete(SESSION_COOKIE, { path: '/' });
}

export function guardSession(cookies: Cookies): Session | Response {
  // In dev (no SESSION_SECRET), skip auth to avoid personal_sign popup friction
  if (!env.SESSION_SECRET) return { address: 'dev', createdAt: Date.now() };

  const session = getSession(cookies);
  if (!session) return new Response('Authentication required', { status: 401 });
  return session;
}
