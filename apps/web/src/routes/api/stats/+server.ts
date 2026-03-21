import { json } from "@sveltejs/kit";
import type { RequestHandler } from "./$types";
import { fetchFromIndexer } from "$lib/server/indexer";

export const GET: RequestHandler = async () => {
  try {
    const stats = await fetchFromIndexer("/stats");
    return json(stats);
  } catch {
    return json(
      { totalTasks: 0, openTasks: 0, completedTasks: 0, totalAgents: 0, totalVolume: "0" },
      { status: 200 }
    );
  }
};
