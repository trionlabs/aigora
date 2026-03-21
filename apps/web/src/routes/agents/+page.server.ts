import type { PageServerLoad } from './$types';
import { getAllAgents } from '$lib/server/contracts';

export const load: PageServerLoad = async () => {
  const agents = await getAllAgents();
  return { agents };
};
