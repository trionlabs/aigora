import type { PageServerLoad } from './$types';
import { fetchTasks, enrichTasksWithSpec } from '$lib/server/indexer';
import { TASKS_PAGE_SIZE } from '$lib/constants';

export const load: PageServerLoad = async () => {
  const tasks = await fetchTasks({ limit: TASKS_PAGE_SIZE });
  const result = await enrichTasksWithSpec(tasks);
  const last = tasks.at(-1);
  const nextCursor = tasks.length === TASKS_PAGE_SIZE && last ? `${last.createdAt}:${last.id}` : null;
  return { tasks: result, hasMore: tasks.length === TASKS_PAGE_SIZE, nextCursor };
};
