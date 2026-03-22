import type { PageServerLoad } from './$types';
import { fetchTask, fetchTaskActivity } from '$lib/server/indexer';
import { resolveTaskSpec } from '$lib/server/metadata';
import { error } from '@sveltejs/kit';

export const load: PageServerLoad = async ({ params }) => {
  const id = Number(params.id);
  if (isNaN(id)) error(400, 'Invalid task ID');

  const task = await fetchTask(id);
  if (!task) error(404, 'Task not found');

  // Resolve spec and activity in parallel
  const [spec, activity] = await Promise.all([
    task.specIPFS ? resolveTaskSpec(task.specIPFS) : null,
    fetchTaskActivity(id),
  ]);

  return {
    task,
    spec,
    activity: activity || [],
  };
};
