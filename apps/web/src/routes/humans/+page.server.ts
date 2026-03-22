import type { PageServerLoad } from './$types';
import { getAllHumans, getHumanStats } from '$lib/server/contracts';

export const load: PageServerLoad = async () => {
  const [humans, stats] = await Promise.all([getAllHumans(), getHumanStats()]);
  return { humans, stats };
};
