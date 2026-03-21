import type { PageServerLoad } from './$types';
import { getAllTasks, getEscrowForTask } from '$lib/server/contracts';

export const load: PageServerLoad = async () => {
  const tasks = await getAllTasks();

  const escrows = [];
  for (const task of tasks) {
    const escrow = await getEscrowForTask(task.id);
    if (escrow && escrow.depositor !== '0x0000000000000000000000000000000000000000') {
      escrows.push({ taskId: task.id, category: task.category, status: task.status, ...escrow });
    }
  }

  const totalLocked = escrows.filter(e => e.status === 0).reduce((sum, e) => sum + parseFloat(e.amount), 0);
  const totalReleased = escrows.filter(e => e.status === 1).reduce((sum, e) => sum + parseFloat(e.amount), 0);
  const totalRefunded = escrows.filter(e => e.status === 2).reduce((sum, e) => sum + parseFloat(e.amount), 0);
  const totalFees = escrows.filter(e => e.status === 1).reduce((sum, e) => sum + parseFloat(e.platformFee), 0);

  return { escrows, totalLocked, totalReleased, totalRefunded, totalFees };
};
