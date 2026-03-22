import type { PageServerLoad } from './$types';
import { redirect } from '@sveltejs/kit';

export const load: PageServerLoad = async ({ url }) => {
	const tab = url.searchParams.get('tab');
	if (tab === 'agents') throw redirect(301, '/agents');
	throw redirect(301, '/humans');
};
