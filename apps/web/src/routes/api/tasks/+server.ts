import { json } from "@sveltejs/kit";
import type { RequestHandler } from "./$types";
import { fetchFromIndexer } from "$lib/server/indexer";

export const GET: RequestHandler = async ({ url }) => {
  const category = url.searchParams.get("category");
  const status = url.searchParams.get("status");
  const limit = url.searchParams.get("limit") ?? "50";

  let query = `/tasks?limit=${limit}`;
  if (category) query += `&category=${category}`;
  if (status) query += `&status=${status}`;

  try {
    const tasks = await fetchFromIndexer(query);
    return json(tasks);
  } catch {
    return json({ error: "Indexer unavailable" }, { status: 503 });
  }
};
