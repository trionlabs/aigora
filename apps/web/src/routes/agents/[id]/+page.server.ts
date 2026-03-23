import type { PageServerLoad } from './$types';
import { error, redirect } from '@sveltejs/kit';
import { fetchParticipant, fetchAgentTasks, fetchAgentBids, fetchServicesByAgent } from '$lib/server/indexer';

export const load: PageServerLoad = async ({ params, url }) => {
	const id = Number(params.id);
	if (isNaN(id)) throw error(404, 'Invalid ID');
	const chainParam = url.searchParams.get('chain');
	const chainId = chainParam ? Number(chainParam) : undefined;

	const [participant, tasks, bids, services] = await Promise.all([
		fetchParticipant(id, chainId),
		fetchAgentTasks(id),
		fetchAgentBids(id),
		fetchServicesByAgent(id),
	]);

	if (!participant) throw error(404, 'Not found');
	if (participant.selfVerified) throw redirect(301, `/humans/${id}`);

	return { participant, tasks, bids, services };
};
