import type { PageServerLoad } from './$types';
import { fetchTask, fetchTaskActivity } from '$lib/server/indexer';
import { resolveTaskSpec, resolveDeliverable } from '$lib/server/metadata';
import { error } from '@sveltejs/kit';

export const load: PageServerLoad = async ({ params }) => {
  const id = Number(params.id);
  if (isNaN(id)) error(400, 'Invalid task ID');

  const task = await fetchTask(id);
  if (!task) error(404, 'Task not found');

  // Resolve spec, deliverable, and activity in parallel
  const [spec, deliverable, activity] = await Promise.all([
    task.specIPFS ? resolveTaskSpec(task.specIPFS) : null,
    task.deliverableIPFS ? resolveDeliverable(task.deliverableIPFS) : null,
    fetchTaskActivity(id),
  ]);

  return {
    task,
    spec,
    deliverable,
    activity: activity || [],
  };
};
