import type { PageServerLoad } from './$types';
import { fetchHuman } from '$lib/server/indexer';
import { error } from '@sveltejs/kit';

export const load: PageServerLoad = async ({ params }) => {
  const id = Number(params.id);
  if (isNaN(id)) throw error(400, 'Invalid human ID');

  const human = await fetchHuman(id);
  if (!human) throw error(404, 'Human not found');
  return { human };
};
