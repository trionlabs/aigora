import type { PageServerLoad } from './$types';
import { fetchServices } from '$lib/server/indexer';

export const load: PageServerLoad = async ({ url }) => {
  const type = url.searchParams.get('type') || undefined;
  const catParam = url.searchParams.get('category');
  const category = catParam ? Number(catParam) : undefined;
  const services = await fetchServices({ type, category, limit: 50 });
  return { services };
};
