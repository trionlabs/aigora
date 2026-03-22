import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { fetchTasks } from '$lib/server/indexer';
import { resolveTaskSpec } from '$lib/server/metadata';

export const GET: RequestHandler = async ({ url }) => {
	const limit = Math.min(Number(url.searchParams.get('limit')) || 30, 50);
	const offset = Number(url.searchParams.get('offset')) || 0;
	const category = url.searchParams.has('category') ? Number(url.searchParams.get('category')) : undefined;
	const status = url.searchParams.has('status') ? Number(url.searchParams.get('status')) : undefined;

	const tasks = await fetchTasks({ limit, offset, category, status });

	const enriched = await Promise.allSettled(
		tasks.map(async (t: any) => {
			if (!t.specIPFS) return t;
			const spec = await resolveTaskSpec(t.specIPFS);
			return { ...t, specTitle: spec?.title || null, specDescription: spec?.description || null };
		})
	);

	const result = enriched.map((r, i) =>
		r.status === 'fulfilled' ? r.value : tasks[i]
	);

	return json({ tasks: result, hasMore: tasks.length === limit });
};
