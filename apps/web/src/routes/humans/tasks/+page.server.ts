import type { PageServerLoad } from './$types';
import { getAllPhysicalTasks } from '$lib/server/contracts';

export const load: PageServerLoad = async () => {
  const tasks = await getAllPhysicalTasks();
  return { tasks };
};
