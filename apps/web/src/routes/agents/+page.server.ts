import type { PageServerLoad } from './$types';
import { fetchAgents } from '$lib/server/indexer';

export const load: PageServerLoad = async () => {
  const agents = await fetchAgents();
  return { agents };
};
