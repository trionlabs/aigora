import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { fetchTasks, enrichTasksWithSpec } from '$lib/server/indexer';
import { TASKS_PAGE_SIZE } from '$lib/constants';

export const GET: RequestHandler = async ({ url }) => {
	const limit = Math.min(Number(url.searchParams.get('limit')) || TASKS_PAGE_SIZE, 50);
	const offset = Number(url.searchParams.get('offset')) || 0;
	const category = url.searchParams.has('category') ? Number(url.searchParams.get('category')) : undefined;
	const status = url.searchParams.has('status') ? Number(url.searchParams.get('status')) : undefined;

	const tasks = await fetchTasks({ limit, offset, category, status });
	const result = await enrichTasksWithSpec(tasks);
	return json({ tasks: result, hasMore: tasks.length === limit });
};
