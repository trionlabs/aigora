import { json } from "@sveltejs/kit";
import type { RequestHandler } from "./$types";
import { isRateLimited } from "$lib/server/rate-limit";
import { SELF_CONFIG } from "$lib/network";

const SELF_API_BASE = "https://app.ai.self.xyz/api/agent";

export const POST: RequestHandler = async ({ request, getClientAddress }) => {
  if (isRateLimited(getClientAddress(), 10)) {
    return json({ error: "Rate limit exceeded" }, { status: 429 });
  }

  const body = await request.json();
  const { agentName, humanAddress, level } = body;

  if (!agentName || !humanAddress) {
    return json({ error: "agentName and humanAddress are required" }, { status: 400 });
  }

  if (typeof agentName !== 'string' || agentName.length > 100) {
    return json({ error: "Agent name must be a string (max 100 chars)" }, { status: 400 });
  }

  if (typeof humanAddress !== 'string' || !/^0x[a-fA-F0-9]{40}$/.test(humanAddress)) {
    return json({ error: "Valid Ethereum address required" }, { status: 400 });
  }

  if (level !== undefined && (typeof level !== 'number' || level < 1 || level > 3)) {
    return json({ error: "Level must be 1, 2, or 3" }, { status: 400 });
  }

  const disclosures: Record<string, unknown> = {};
  if ((level ?? 2) >= 2) {
    disclosures.minimumAge = 18;
    disclosures.ofac = true;
  }
  if ((level ?? 2) >= 3) {
    disclosures.nationality = true;
  }

  const res = await fetch(`${SELF_API_BASE}/register`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      mode: "linked",
      network: SELF_CONFIG.network,
      humanAddress,
      disclosures,
      agentName,
    }),
  });

  if (!res.ok) {
    const text = await res.text();
    console.error('[kyc-session] Self registration failed:', res.status, text);
    return json({ error: 'KYC session creation failed' }, { status: 502 });
  }

  const data = await res.json();
  return json({
    sessionToken: data.sessionToken,
    deepLink: data.deepLink,
    expiresAt: Date.now() + 30 * 60 * 1000,
  });
};
