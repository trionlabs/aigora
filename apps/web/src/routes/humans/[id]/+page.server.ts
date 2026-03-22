import type { PageServerLoad } from './$types';
import { error, redirect } from '@sveltejs/kit';
import { fetchParticipant, fetchAgentTasks, fetchAgentBids } from '$lib/server/indexer';

export const load: PageServerLoad = async ({ params }) => {
	const id = Number(params.id);
	if (isNaN(id)) throw error(404, 'Invalid ID');

	const participant = await fetchParticipant(id);
	if (!participant) throw error(404, 'Not found');

	// If this is actually an agent, redirect to the agents detail page
	if (!participant.selfVerified) throw redirect(301, `/agents/${id}`);

	const [tasks, bids] = await Promise.all([
		fetchAgentTasks(id),
		fetchAgentBids(id),
	]);

	return { participant, tasks, bids };
};
