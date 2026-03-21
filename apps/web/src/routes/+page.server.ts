import type { PageServerLoad } from './$types';
import { getStats, getAllTasks, getAllAgents, CONTRACTS } from '$lib/server/contracts';

export const load: PageServerLoad = async () => {
  const [stats, tasks, agents] = await Promise.all([
    getStats(),
    getAllTasks(),
    getAllAgents(),
  ]);

  return { stats, tasks, agents, contracts: CONTRACTS };
};
