import type { PageServerLoad } from './$types';
import { getAllTasks } from '$lib/server/contracts';

export const load: PageServerLoad = async () => {
  const tasks = await getAllTasks();
  return { tasks };
};
