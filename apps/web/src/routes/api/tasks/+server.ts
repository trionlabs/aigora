import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { fetchTasks, enrichTasksWithSpec } from '$lib/server/indexer';
import { TASKS_PAGE_SIZE } from '$lib/constants';
import { isRateLimited } from '$lib/server/rate-limit';

export const GET: RequestHandler = async ({ url, getClientAddress }) => {
	if (isRateLimited(getClientAddress(), 30)) {
		return json({ error: 'Rate limit exceeded' }, { status: 429 });
	}
	const limit = Math.min(Number(url.searchParams.get('limit')) || TASKS_PAGE_SIZE, 50);
	const cursor = url.searchParams.get('cursor') || undefined;
	const category = url.searchParams.has('category') ? Number(url.searchParams.get('category')) : undefined;
	const status = url.searchParams.has('status') ? Number(url.searchParams.get('status')) : undefined;

	const tasks = await fetchTasks({ limit, cursor, category, status });

	// Race enrichment against 3s timeout — never hang on slow IPFS
	let result: typeof tasks;
	try {
		result = await Promise.race([
			enrichTasksWithSpec(tasks),
			new Promise<typeof tasks>((_, reject) => setTimeout(() => reject(new Error('enrichment timeout')), 3_000)),
		]);
	} catch {
		result = tasks;
	}

	// Build next cursor from last item: "created_at:id"
	const last = tasks.at(-1);
	const nextCursor = tasks.length === limit && last ? `${last.createdAt}:${last.id}` : null;

	return json({ tasks: result, hasMore: tasks.length === limit, nextCursor });
};
