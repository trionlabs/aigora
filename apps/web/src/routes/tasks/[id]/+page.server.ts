import type { PageServerLoad } from './$types';
import { fetchTask, fetchTaskActivity } from '$lib/server/indexer';
import { resolveTaskSpec, resolveDeliverable } from '$lib/server/metadata';
import { error } from '@sveltejs/kit';

export const load: PageServerLoad = async ({ params }) => {
  const id = Number(params.id);
  if (isNaN(id)) error(400, 'Invalid task ID');

  const task = await fetchTask(id);
  if (!task) error(404, 'Task not found');

  // Spec + activity are critical for render — await them
  const [spec, activity] = await Promise.all([
    task.specIPFS ? resolveTaskSpec(task.specIPFS) : null,
    fetchTaskActivity(id),
  ]);

  // Deliverable is only shown for status >= 2 — stream it
  const deliverable = task.deliverableIPFS
    ? resolveDeliverable(task.deliverableIPFS).catch(() => null)
    : Promise.resolve(null);

  return {
    task,
    spec,
    deliverable,
    activity: activity || [],
    dispute: task.dispute ?? null,
  };
};
