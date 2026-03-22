import type { Cookies } from '@sveltejs/kit';
import { verifyMessage } from 'viem';

const SESSION_COOKIE = 'aigora_session';
const SESSION_MAX_AGE = 60 * 60 * 24; // 24 hours

export interface Session {
  address: string;
  createdAt: number;
}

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
  // Timestamp must be recent (within 5 minutes)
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

  cookies.set(SESSION_COOKIE, JSON.stringify(session), {
    path: '/',
    httpOnly: true,
    sameSite: 'strict',
    secure: true,
    maxAge: SESSION_MAX_AGE,
  });

  return { ok: true };
}

/**
 * Read and validate the current session from cookies.
 * Returns the session if valid, null otherwise.
 */
export function getSession(cookies: Cookies): Session | null {
  const raw = cookies.get(SESSION_COOKIE);
  if (!raw) return null;

  try {
    const session: Session = JSON.parse(raw);
    if (!session.address || !session.createdAt) return null;

    // Check expiry
    if (Date.now() - session.createdAt > SESSION_MAX_AGE * 1000) {
      cookies.delete(SESSION_COOKIE, { path: '/' });
      return null;
    }

    return session;
  } catch {
    return null;
  }
}

/**
 * Clear the session cookie.
 */
export function clearSession(cookies: Cookies) {
  cookies.delete(SESSION_COOKIE, { path: '/' });
}

/**
 * Guard: returns a 401 Response if no valid session, or the session if valid.
 * Use: const auth = guardSession(cookies); if (auth instanceof Response) return auth;
 */
export function guardSession(cookies: Cookies): Session | Response {
  const session = getSession(cookies);
  if (!session) return new Response('Authentication required', { status: 401 });
  return session;
}
