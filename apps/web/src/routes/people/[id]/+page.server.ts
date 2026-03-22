import type { PageServerLoad } from './$types';
import { error, redirect } from '@sveltejs/kit';
import { fetchParticipantType } from '$lib/server/indexer';

export const load: PageServerLoad = async ({ params }) => {
	const id = Number(params.id);
	if (isNaN(id)) throw error(404, 'Invalid ID');

	const p = await fetchParticipantType(id);
	if (!p) throw error(404, 'Not found');

	throw redirect(301, p.selfVerified ? `/humans/${id}` : `/agents/${id}`);
};
