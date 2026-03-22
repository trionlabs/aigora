import { json } from "@sveltejs/kit";
import type { RequestHandler } from "./$types";

const SELF_API_BASE = "https://app.ai.self.xyz/api/agent";

export const POST: RequestHandler = async ({ request }) => {
  const body = await request.json();
  const { agentName, humanAddress, level } = body;

  if (!agentName || !humanAddress) {
    return json({ error: "agentName and humanAddress are required" }, { status: 400 });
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
      mode: "agent-identity",
      network: "testnet",
      humanAddress,
      disclosures,
      agentName,
    }),
  });

  if (!res.ok) {
    const text = await res.text();
    return json({ error: `Self registration failed: ${text}` }, { status: res.status });
  }

  const data = await res.json();
  return json({
    sessionToken: data.sessionToken,
    deepLink: data.deepLink,
    expiresAt: Date.now() + 30 * 60 * 1000,
  });
};
