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

  if (!res.ok) {
    return json({ status: "failed", error: "Failed to check status" });
  }

  const data = await res.json();

  let status = "pending";
  if (data.status === "completed" || data.verified) status = "verified";
  else if (data.status === "failed" || data.error) status = "failed";
  else if (data.status === "expired") status = "expired";

  return json({
    status,
    agentId: data.agentId ?? null,
    agentKey: data.agentKey ?? null,
  });
};
