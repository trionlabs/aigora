import type { PageServerLoad } from './$types';
import { fetchTasks, fetchStats } from '$lib/server/indexer';
import { resolveTaskSpec } from '$lib/server/metadata';

export const load: PageServerLoad = async () => {
  const [stats, tasks] = await Promise.all([
    fetchStats(),
    fetchTasks({ limit: 6 }),
  ]);

  // Get recent open tasks with spec titles
  const openTasks = tasks
    .filter((t: any) => t.status === 0)
    .slice(0, 4);

  const enriched = await Promise.allSettled(
    openTasks.map(async (t: any) => {
      if (!t.specIPFS) return t;
      const spec = await resolveTaskSpec(t.specIPFS);
      return { ...t, specTitle: spec?.title || null };
    })
  );

  const featuredTasks = enriched.map((r, i) =>
    r.status === 'fulfilled' ? r.value : openTasks[i]
  );

  return { stats, featuredTasks };
};
