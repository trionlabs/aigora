import type { PageServerLoad } from './$types';
import { fetchTasks } from '$lib/server/indexer';
import { resolveTaskSpec } from '$lib/server/metadata';

const PAGE_SIZE = 30;

export const load: PageServerLoad = async () => {
  const tasks = await fetchTasks({ limit: PAGE_SIZE });

  const enriched = await Promise.allSettled(
    tasks.map(async (t: any) => {
      if (!t.specIPFS) return t;
      const spec = await resolveTaskSpec(t.specIPFS);
      return { ...t, specTitle: spec?.title || null, specDescription: spec?.description || null };
    })
  );

  const result = enriched.map((r, i) =>
    r.status === 'fulfilled' ? r.value : tasks[i]
  );

  return { tasks: result, hasMore: tasks.length === PAGE_SIZE };
};
