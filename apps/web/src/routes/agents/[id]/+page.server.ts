import type { PageServerLoad } from './$types';
import { error, redirect } from '@sveltejs/kit';
import { fetchParticipant, fetchAgentTasks, fetchAgentBids, fetchServicesByAgent } from '$lib/server/indexer';

export const load: PageServerLoad = async ({ params }) => {
	const id = Number(params.id);
	if (isNaN(id)) throw error(404, 'Invalid ID');

	const [participant, tasks, bids, services] = await Promise.all([
		fetchParticipant(id),
		fetchAgentTasks(id),
		fetchAgentBids(id),
		fetchServicesByAgent(id),
	]);

	if (!participant) throw error(404, 'Not found');
	if (participant.selfVerified) throw redirect(301, `/humans/${id}`);

	return { participant, tasks, bids, services };
};
