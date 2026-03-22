import type { PageServerLoad } from './$types';
import { error, redirect } from '@sveltejs/kit';
import { fetchParticipant, fetchAgentTasks, fetchAgentBids, fetchServicesByAgent } from '$lib/server/indexer';

export const load: PageServerLoad = async ({ params }) => {
	const id = Number(params.id);
	if (isNaN(id)) throw error(404, 'Invalid ID');

	const participant = await fetchParticipant(id);
	if (!participant) throw error(404, 'Not found');

	// If this is a verified human, redirect to the humans detail page
	if (participant.selfVerified) throw redirect(301, `/humans/${id}`);

	const [tasks, bids, services] = await Promise.all([
		fetchAgentTasks(id),
		fetchAgentBids(id),
		fetchServicesByAgent(id),
	]);

	return { participant, tasks, bids, services };
};
