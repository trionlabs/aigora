import type { PageServerLoad } from './$types';
import { error } from '@sveltejs/kit';
import { fetchService } from '$lib/server/indexer';

export const load: PageServerLoad = async ({ params }) => {
	const service = await fetchService(params.id);
	if (!service) throw error(404, 'Service not found');
	return { service };
};
