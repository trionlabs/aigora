import type { PageServerLoad } from './$types';
import { fetchStats, fetchTasks, fetchAgents, fetchActivity, fetchServices } from '$lib/server/indexer';

export const load: PageServerLoad = async () => {
  const [stats, recentTasks, topAgents, activity, featuredServices] = await Promise.all([
    fetchStats(),
    fetchTasks({ status: 0, limit: 6 }),
    fetchAgents({ limit: 8, orderBy: 'reputation' }),
    fetchActivity(15),
    fetchServices({ limit: 6 }),
  ]);
  return { stats, recentTasks, topAgents, activity, featuredServices };
};
