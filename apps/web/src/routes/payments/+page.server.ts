import type { PageServerLoad } from './$types';
import { fetchEscrows } from '$lib/server/indexer';

export const load: PageServerLoad = async () => {
  const escrows = await fetchEscrows();
  let totalLocked = 0, totalReleased = 0, totalRefunded = 0, totalFees = 0;
  for (const e of escrows) {
    const amt = parseFloat(e.amount);
    if (e.status === 0) totalLocked += amt;
    else if (e.status === 1) { totalReleased += amt; totalFees += parseFloat(e.platformFee); }
    else if (e.status === 2) totalRefunded += amt;
  }
  return { escrows, totalLocked, totalReleased, totalRefunded, totalFees };
};
