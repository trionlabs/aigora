import type { PageServerLoad } from './$types';
import { error } from '@sveltejs/kit';
import { fetchParticipant, fetchAgentTasks, fetchAgentBids, fetchServicesByAgent } from '$lib/server/indexer';

export const load: PageServerLoad = async ({ params }) => {
	const id = Number(params.id);
	if (isNaN(id)) throw error(404, 'Invalid participant ID');

	const participant = await fetchParticipant(id);
	if (!participant) throw error(404, 'Participant not found');

	const [tasks, bids, services] = await Promise.all([
		fetchAgentTasks(id),
		fetchAgentBids(id),
		fetchServicesByAgent(id),
	]);

	return { participant, tasks, bids, services };
};
