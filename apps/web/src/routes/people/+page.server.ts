import type { PageServerLoad } from './$types';
import { fetchParticipants } from '$lib/server/indexer';

export const load: PageServerLoad = async () => {
	const participants = await fetchParticipants();
	return { participants };
};
