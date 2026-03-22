import type { PageServerLoad } from './$types';
import { fetchAgent, fetchAgentTasks, fetchAgentBids } from '$lib/server/indexer';
import { error } from '@sveltejs/kit';

export const load: PageServerLoad = async ({ params }) => {
  const id = Number(params.id);
  if (isNaN(id)) throw error(400, 'Invalid agent ID');

  const [agent, tasks, bids] = await Promise.all([
    fetchAgent(id),
    fetchAgentTasks(id),
    fetchAgentBids(id),
  ]);
  if (!agent) throw error(404, 'Agent not found');
  return { agent, tasks, bids };
};
