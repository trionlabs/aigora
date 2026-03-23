import { json, error } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { env } from '$env/dynamic/private';
import { guardSession } from '$lib/server/auth';
import { isRateLimited } from '$lib/server/rate-limit';
import type { AgentMetadataV1 } from '$lib/server/metadata';

const MAX_SIZE = 64 * 1024; // 64 KB
const URL_RE = /^https:\/\/.+/;
const VALID_ENDPOINT_TYPES = ['x402', 'a2a', 'mcp', 'rest', 'wallet'] as const;

export const POST: RequestHandler = async ({ request, cookies, getClientAddress }) => {
  const auth = guardSession(cookies);
  if (auth instanceof Response) return auth;
  if (isRateLimited(getClientAddress(), 5)) {
    throw error(429, 'Rate limit exceeded');
  }

  const ct = request.headers.get('content-type') ?? '';
  if (!ct.includes('application/json')) {
    throw error(415, 'Content-Type must be application/json');
  }

  const text = await request.text();
  if (text.length > MAX_SIZE) {
    throw error(413, `Payload exceeds ${MAX_SIZE / 1024} KB limit`);
  }

  let body: AgentMetadataV1;
  try {
    body = JSON.parse(text);
  } catch {
    throw error(400, 'Invalid JSON');
  }

  // Validate required fields
  if (body.type !== 'Agent') {
    throw error(400, 'type must be "Agent"');
  }
  if (!body.name || typeof body.name !== 'string' || body.name.trim().length < 2) {
    throw error(400, 'name is required (min 2 characters)');
  }
  if (!body.description || typeof body.description !== 'string' || body.description.trim().length < 10) {
    throw error(400, 'description is required (min 10 characters)');
  }
  if (body.name.length > 100) {
    throw error(400, 'name must be under 100 characters');
  }
  if (body.description.length > 2000) {
    throw error(400, 'description must be under 2000 characters');
  }

  // Validate skills
  if (body.skills) {
    if (!Array.isArray(body.skills) || body.skills.length > 20) {
      throw error(400, 'skills must be an array of up to 20 strings');
    }
    if (body.skills.some((s: unknown) => typeof s !== 'string' || (s as string).length > 50)) {
      throw error(400, 'Each skill must be a string under 50 chars');
    }
  }

  // Validate supportedCategories
  if (body.supportedCategories) {
    if (!Array.isArray(body.supportedCategories) || body.supportedCategories.some((c: unknown) => typeof c !== 'number' || (c as number) < 0 || (c as number) > 7)) {
      throw error(400, 'supportedCategories must be numbers 0-7');
    }
  }

  // Validate endpoints
  if (body.endpoints) {
    if (!Array.isArray(body.endpoints) || body.endpoints.length > 10) {
      throw error(400, 'endpoints must be an array of up to 10 entries');
    }
    for (const ep of body.endpoints) {
      if (!VALID_ENDPOINT_TYPES.includes(ep.type as any)) {
        throw error(400, `Invalid endpoint type: ${ep.type}`);
      }
      if (ep.type === 'wallet') continue;
      if (!ep.url || !URL_RE.test(ep.url)) {
        throw error(400, `Endpoint URL must be https:// — got: ${ep.url}`);
      }
    }
  }

  // Build clean metadata object (strip unexpected fields)
  const metadata: AgentMetadataV1 = {
    type: 'Agent',
    name: body.name.trim(),
    description: body.description.trim(),
    ...(body.image && typeof body.image === 'string' ? { image: body.image } : {}),
    ...(body.skills?.length ? { skills: body.skills.map((s: string) => s.trim()) } : {}),
    ...(body.supportedCategories?.length ? { supportedCategories: body.supportedCategories } : {}),
    ...(body.endpoints?.length ? { endpoints: body.endpoints } : {}),
    ...(typeof body.x402Support === 'boolean' ? { x402Support: body.x402Support } : {}),
    ...(typeof body.active === 'boolean' ? { active: body.active } : {}),
    supportedTrust: body.supportedTrust ?? ['reputation'],
  };

  // Upload to Pinata
  if (env.PINATA_API_KEY) {
    const res = await fetch('https://api.pinata.cloud/pinning/pinJSONToIPFS', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${env.PINATA_API_KEY}`,
      },
      body: JSON.stringify({
        pinataContent: metadata,
        pinataMetadata: { name: `agent-${metadata.name.slice(0, 30)}` },
      }),
    });
    if (!res.ok) {
      const msg = await res.text().catch(() => 'Unknown error');
      console.error('[ipfs-metadata] upload failed:', msg);
      throw error(502, 'IPFS upload failed');
    }
    const { IpfsHash } = await res.json();
    return json({ cid: `ipfs://${IpfsHash}` });
  }

  // Dev fallback
  const { createHash } = await import('crypto');
  const hash = createHash('sha256').update(JSON.stringify(metadata)).digest('hex').slice(0, 32);
  return json({ cid: `ipfs://${hash}` });
};
