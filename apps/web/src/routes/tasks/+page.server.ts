import type { PageServerLoad } from './$types';
import { fetchTasks } from '$lib/server/indexer';

export const load: PageServerLoad = async () => {
  const tasks = await fetchTasks();
  return { tasks };
};
