import { json } from "@sveltejs/kit";
import type { RequestHandler } from "./$types";
import { isRateLimited } from "$lib/server/rate-limit";

const SELF_API_BASE = "https://app.ai.self.xyz/api/agent";

export const POST: RequestHandler = async ({ request, getClientAddress }) => {
  if (isRateLimited(getClientAddress(), 20)) {
    return json({ error: "Rate limit exceeded" }, { status: 429 });
  }
  const body = await request.json().catch(() => ({}));
  const sessionToken = body.token;
  if (!sessionToken || typeof sessionToken !== 'string') {
    return json({ error: "token required in request body" }, { status: 400 });
  }

  const res = await fetch(`${SELF_API_BASE}/register/status`, {
    headers: { Authorization: `Bearer ${sessionToken}` },
  });

  if (res.status === 410) {
    return json({ status: "expired", sessionToken: null });
  }

  if (!res.ok) {
    console.error('[kyc-status] Self API returned', res.status);
    return json({ status: "failed", error: 'KYC status check failed' });
  }

  const data = await res.json();

  // Self API uses "stage" not "status":
  // qr-ready -> proof-received -> pending -> completed | failed
  let status = "pending";
  if (data.stage === "completed") status = "verified";
  else if (data.stage === "failed") status = "failed";
  else if (data.stage === "qr-ready") status = "pending";
  else if (data.stage === "proof-received") status = "proof-received";
  else if (data.stage === "pending") status = "pending";

  return json({
    status,
    // Session token rotates on every response - client must use the new one
    sessionToken: data.sessionToken ?? null,
    agentId: data.agentId ?? null,
    credentials: data.credentials ?? null,
    stage: data.stage ?? null,
  });
};
