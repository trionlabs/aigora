import type { PageServerLoad } from './$types';
import { fetchEscrows } from '$lib/server/indexer';

export const load: PageServerLoad = async () => {
  const escrows = await fetchEscrows();
  const totalLocked = escrows.filter((e: any) => e.status === 0).reduce((sum: number, e: any) => sum + parseFloat(e.amount), 0);
  const totalReleased = escrows.filter((e: any) => e.status === 1).reduce((sum: number, e: any) => sum + parseFloat(e.amount), 0);
  const totalRefunded = escrows.filter((e: any) => e.status === 2).reduce((sum: number, e: any) => sum + parseFloat(e.amount), 0);
  const totalFees = escrows.filter((e: any) => e.status === 1).reduce((sum: number, e: any) => sum + parseFloat(e.platformFee), 0);
  return { escrows, totalLocked, totalReleased, totalRefunded, totalFees };
};
