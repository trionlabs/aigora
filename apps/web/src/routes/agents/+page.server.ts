import type { PageServerLoad } from './$types';
import { getAllAgents, getKYCStatus } from '$lib/server/contracts';

export const load: PageServerLoad = async () => {
  const agents = await getAllAgents();

  // Enrich agents with KYC status from KYCGateway contract
  const enriched = await Promise.all(
    agents.map(async (a) => {
      const kyc = await getKYCStatus(a.owner);
      return { ...a, kyc };
    })
  );

  return { agents: enriched };
};
