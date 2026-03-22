import type { PageServerLoad } from './$types';
import { fetchTasks, fetchAgents, fetchStats, fetchActivity } from '$lib/server/indexer';
import { getProtocolParams } from '$lib/server/contracts';
import { CONTRACTS } from '$lib/addresses';

export const load: PageServerLoad = async () => {
  const [indexerStats, tasks, agents, protocol, activity] = await Promise.all([
    fetchStats(),
    fetchTasks({ limit: 6 }),
    fetchAgents({ limit: 50 }),
    getProtocolParams(),
    fetchActivity(10),
  ]);

  const stats = {
    totalAgents: indexerStats.totalAgents,
    totalTasks: indexerStats.totalTasks,
    platformFeeBps: protocol.platformFeeBps,
    maxRevisions: protocol.maxRevisions,
    reviewTimeout: protocol.reviewTimeout,
  };

  // Top agents by reputation (first 5)
  const topAgents = [...agents]
    .sort((a: any, b: any) => b.reputation - a.reputation)
    .slice(0, 5);

  return { stats, tasks, agents, topAgents, activity, contracts: CONTRACTS };
};
