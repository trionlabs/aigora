import { json, error } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { env } from '$env/dynamic/private';
import { guardSession } from '$lib/server/auth';
import { isRateLimited } from '$lib/server/rate-limit';

const MAX_COMMENT_LENGTH = 1000;

export const POST: RequestHandler = async ({ request, cookies, getClientAddress }) => {
  const auth = guardSession(cookies);
  if (auth instanceof Response) return auth;
  if (isRateLimited(getClientAddress(), 10)) {
    throw error(429, 'Rate limit exceeded');
  }

  const body = await request.json().catch(() => {
    throw error(400, 'Invalid JSON');
  });

  const { taskId, comment, score, timestamp } = body;

  if (typeof comment !== 'string' || comment.trim().length === 0) {
    throw error(400, 'comment is required');
  }
  if (comment.length > MAX_COMMENT_LENGTH) {
    throw error(400, `comment must be under ${MAX_COMMENT_LENGTH} characters`);
  }
  if (typeof score !== 'number' || score < 0 || score > 100) {
    throw error(400, 'score must be 0-100');
  }

  const content = {
    taskId: taskId ?? null,
    comment: comment.trim(),
    score,
    timestamp: timestamp ?? Date.now(),
  };

  if (env.PINATA_API_KEY) {
    const res = await fetch('https://api.pinata.cloud/pinning/pinJSONToIPFS', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${env.PINATA_API_KEY}`,
      },
      body: JSON.stringify({
        pinataContent: content,
        pinataMetadata: { name: `feedback-task-${taskId ?? 'unknown'}` },
      }),
    });
    if (!res.ok) {
      const msg = await res.text().catch(() => 'Unknown error');
      console.error('[ipfs-feedback] upload failed:', msg);
      throw error(502, 'IPFS upload failed');
    }
    const { IpfsHash } = await res.json();
    return json({ cid: IpfsHash });
  }

  // Dev fallback
  const { createHash } = await import('crypto');
  const hash = createHash('sha256').update(JSON.stringify(content)).digest('hex').slice(0, 32);
  return json({ cid: hash });
};
