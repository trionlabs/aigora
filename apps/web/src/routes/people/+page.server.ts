import type { PageServerLoad } from './$types';
import { fetchAgents, fetchHumans } from '$lib/server/indexer';

export const load: PageServerLoad = async () => {
	const [agents, humans] = await Promise.all([
		fetchAgents(),
		fetchHumans(),
	]);
	return { agents, humans };
};
