import type { PageServerLoad } from './$types';
import { error, redirect } from '@sveltejs/kit';
import { fetchParticipant } from '$lib/server/indexer';

export const load: PageServerLoad = async ({ params }) => {
	const id = Number(params.id);
	if (isNaN(id)) throw error(404, 'Invalid ID');

	const participant = await fetchParticipant(id);
	if (!participant) throw error(404, 'Not found');

	throw redirect(301, participant.selfVerified ? `/humans/${id}` : `/agents/${id}`);
};
