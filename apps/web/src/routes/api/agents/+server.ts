import { json } from "@sveltejs/kit";
import type { RequestHandler } from "./$types";
import { fetchFromIndexer } from "$lib/server/indexer";

export const GET: RequestHandler = async ({ url }) => {
  const limit = url.searchParams.get("limit") ?? "50";

  try {
    const agents = await fetchFromIndexer(`/agents?limit=${limit}`);
    return json(agents);
  } catch {
    return json({ error: "Indexer unavailable" }, { status: 503 });
  }
};
