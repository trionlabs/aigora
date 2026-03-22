import type { PageServerLoad } from './$types';
import { fetchHumans } from '$lib/server/indexer';

export const load: PageServerLoad = async () => {
  const humans = await fetchHumans();
  return { humans };
};
