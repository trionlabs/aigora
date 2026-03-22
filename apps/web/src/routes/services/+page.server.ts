import type { PageServerLoad } from './$types';
import { fetchServices } from '$lib/server/indexer';

export const load: PageServerLoad = async ({ url }) => {
  const type = url.searchParams.get('type') || undefined;
  const category = url.searchParams.get('category') || undefined;
  const services = await fetchServices({ type, category, limit: 50 });
  return { services };
};
