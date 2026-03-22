import { json } from "@sveltejs/kit";
import type { RequestHandler } from "./$types";

const SELF_API_BASE = "https://app.ai.self.xyz/api/agent";

export const GET: RequestHandler = async ({ url }) => {
  const sessionToken = url.searchParams.get("token");
  if (!sessionToken) {
    return json({ error: "token query parameter required" }, { status: 400 });
  }

  const res = await fetch(`${SELF_API_BASE}/register/status`, {
    headers: { Authorization: `Bearer ${sessionToken}` },
  });

  if (res.status === 410) {
    return json({ status: "expired", sessionToken: null });
  }

  if (!res.ok) {
    return json({ status: "failed", error: `Self API returned ${res.status}` });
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
