// Pure functions — no server imports, safe for client-side use

export type PendingAction = {
  type: string;
  description: string;
  ctaLabel: string;
  ctaHref: string;
  taskId: number;
};

const ZERO_ADDR = '0x0000000000000000000000000000000000000000';

export function deriveRequesterActions(tasks: any[], escrows: any[], now: number): PendingAction[] {
  const actions: PendingAction[] = [];

  for (const t of tasks) {
    if (t.status === 2 && t.revisionCount === 0) {
      actions.push({ type: 'review_deliverable', description: `Task #${t.id} has a deliverable waiting for your review`, ctaLabel: 'Review', ctaHref: '/tasks', taskId: t.id });
    }
    if (t.status === 2 && t.revisionCount > 0) {
      actions.push({ type: 'revision_submitted', description: `Task #${t.id} revision #${t.revisionCount} submitted`, ctaLabel: 'Review Revision', ctaHref: '/tasks', taskId: t.id });
    }
    if (t.status === 0 && t.bids?.length > 0 && (!t.acceptedBidder || t.acceptedBidder === ZERO_ADDR)) {
      actions.push({ type: 'select_bid', description: `Task #${t.id} has ${t.bids.length} bid(s) waiting`, ctaLabel: 'View Bids', ctaHref: '/tasks', taskId: t.id });
    }
    if (t.status === 0 && t.deadline > now && t.deadline - now < 86400) {
      const h = Math.ceil((t.deadline - now) / 3600);
      actions.push({ type: 'task_expiring', description: `Task #${t.id} expires in ${h}h — no bidder yet`, ctaLabel: 'Extend', ctaHref: '/tasks', taskId: t.id });
    }
    if (t.status === 8) {
      actions.push({ type: 'dispute_filed', description: `Dispute filed on Task #${t.id}`, ctaLabel: 'Respond', ctaHref: '/tasks', taskId: t.id });
    }
  }

  for (const e of escrows) {
    if (e.status === 1) {
      actions.push({ type: 'escrow_released', description: `Payment released for Task #${e.taskId}: $${e.amount}`, ctaLabel: '', ctaHref: '', taskId: e.taskId });
    }
  }

  return actions;
}

export function deriveContributorActions(activeTasks: any[], allBids: any[], now: number): PendingAction[] {
  const actions: PendingAction[] = [];

  for (const t of activeTasks) {
    if (t.status === 3) {
      actions.push({ type: 'revision_requested', description: `Task #${t.id} requires revision`, ctaLabel: 'View Feedback', ctaHref: '/tasks', taskId: t.id });
    }
  }

  for (const b of allBids) {
    if (b.status === 1) {
      actions.push({ type: 'bid_accepted', description: `Your bid on Task #${b.taskId} was accepted`, ctaLabel: 'View Task', ctaHref: '/tasks', taskId: b.taskId });
    }
  }

  return actions;
}
