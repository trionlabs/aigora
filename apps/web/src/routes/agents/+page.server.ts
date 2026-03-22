import type { PageServerLoad } from './$types';
import { getAllAgents, getKYCStatus } from '$lib/server/contracts';

export const load: PageServerLoad = async () => {
  const agents = await getAllAgents();

  // Enrich agents with KYC status from Self Protocol registry
  const enriched = await Promise.all(
    agents.map(async (a) => {
      const kyc = await getKYCStatus(a.id);
      return { ...a, kyc };
    })
  );

  return { agents: enriched };
};
