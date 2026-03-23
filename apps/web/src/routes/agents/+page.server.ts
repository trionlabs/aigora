import type { PageServerLoad } from './$types';
import { fetchAgents } from '$lib/server/indexer';

export const load: PageServerLoad = async ({ url }) => {
	const chainParam = url.searchParams.get('chain');
	const chainId = chainParam ? Number(chainParam) : undefined;
	const agents = await fetchAgents({ chainId });
	return { agents, chainId };
};
