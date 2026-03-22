// Shared utility functions for the Aigora frontend

export function addr(a: string): string {
  if (!a || a === '0x0000000000000000000000000000000000000000') return '\u2014';
  return a.slice(0, 6) + '\u2026' + a.slice(-4);
}

export function deadline(ts: number): string {
  if (!ts) return '\u2014';
  const d = new Date(ts * 1000);
  const now = Date.now();
  const diff = ts * 1000 - now;

  if (diff < 0) return 'expired';
  if (diff < 3600_000) return `${Math.ceil(diff / 60_000)}m left`;
  if (diff < 86400_000) return `${Math.ceil(diff / 3600_000)}h left`;

  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

export const categoryLabel: Record<number, string> = {
  0: 'data',
  1: 'content',
  2: 'code',
  3: 'defi',
  4: 'design',
  5: 'research',
  6: 'marketing',
  7: 'other',
};

export const categoryIcon: Record<number, string> = {
  0: '{}',
  1: 'Aa',
  2: '</>',
  3: '$',
  4: '◈',
  5: '◎',
  6: '📣',
  7: '•',
};

export const statusLabel: Record<number, string> = {
  0: 'open',
  1: 'active',
  2: 'review',
  3: 'revision',
  4: 'done',
  5: 'auto',
  6: 'cancelled',
  7: 'expired',
  8: 'disputed',
};

export const escrowLabel: Record<number, string> = {
  0: 'locked',
  1: 'released',
  2: 'refunded',
  3: 'disputed',
};

export function statusColor(status: number): string {
  switch (status) {
    case 0: return 'text-accent'; // open
    case 1: return 'text-sky-400'; // active
    case 2: return 'text-amber-400'; // review
    case 3: return 'text-orange-400'; // revision
    case 4: return 'text-emerald-400'; // done
    case 5: return 'text-emerald-400'; // auto-approved
    case 6: return 'text-text-muted'; // cancelled
    case 7: return 'text-text-muted'; // expired
    case 8: return 'text-rose-400'; // disputed
    default: return 'text-text-muted';
  }
}

export function escrowColor(status: number): string {
  switch (status) {
    case 0: return 'text-accent'; // locked
    case 1: return 'text-emerald-400'; // released
    case 2: return 'text-text-muted'; // refunded
    case 3: return 'text-rose-400'; // disputed
    default: return 'text-text-muted';
  }
}

export function statusDot(status: number): string {
  switch (status) {
    case 0: return 'bg-accent'; // open
    case 1: return 'bg-sky-400 animate-pulse'; // active
    case 2: return 'bg-amber-400 animate-pulse'; // review
    case 3: return 'bg-orange-400'; // revision
    case 4: return 'bg-emerald-400'; // done
    case 5: return 'bg-emerald-400'; // auto
    case 6: return 'bg-text-muted'; // cancelled
    case 7: return 'bg-text-muted'; // expired
    case 8: return 'bg-rose-400 animate-pulse'; // disputed
    default: return 'bg-text-muted';
  }
}

export function categoryColor(cat: number): string {
  switch (cat) {
    case 0: return 'text-cyan-400 bg-cyan-400/10 border-cyan-400/30'; // data
    case 1: return 'text-violet-400 bg-violet-400/10 border-violet-400/30'; // content
    case 2: return 'text-emerald-400 bg-emerald-400/10 border-emerald-400/30'; // code
    case 3: return 'text-yellow-400 bg-yellow-400/10 border-yellow-400/30'; // defi
    case 4: return 'text-rose-400 bg-rose-400/10 border-rose-400/30'; // design
    case 5: return 'text-blue-400 bg-blue-400/10 border-blue-400/30'; // research
    case 6: return 'text-orange-400 bg-orange-400/10 border-orange-400/30'; // marketing
    case 7: return 'text-slate-400 bg-slate-400/10 border-slate-400/30'; // other
    default: return 'text-text-muted bg-surface-2 border-border';
  }
}

export function categoryBorderColor(cat: number): string {
  switch (cat) {
    case 0: return 'border-l-cyan-400';    // data
    case 1: return 'border-l-violet-400';   // content
    case 2: return 'border-l-emerald-400';  // code
    case 3: return 'border-l-yellow-400';   // defi
    case 4: return 'border-l-rose-400';     // design
    case 5: return 'border-l-blue-400';     // research
    case 6: return 'border-l-orange-400';   // marketing
    case 7: return 'border-l-slate-400';    // other
    default: return 'border-l-border-dim';
  }
}

export function budgetRange(bids: any[]): string {
  if (!bids || bids.length === 0) return '';
  const prices = bids.map((b: any) => parseFloat(b.proposedPrice)).filter(p => !isNaN(p));
  if (prices.length === 0) return '';
  const min = Math.min(...prices);
  const max = Math.max(...prices);
  if (min === max) return `$${min.toFixed(0)}`;
  return `$${min.toFixed(0)}–$${max.toFixed(0)}`;
}

export function avgFeedbackScores(feedbacks: { quality: number; timeliness: number; accuracy: number }[]) {
  if (feedbacks.length === 0) return { quality: 0, timeliness: 0, accuracy: 0 };
  let q = 0, t = 0, a = 0;
  for (const f of feedbacks) { q += f.quality; t += f.timeliness; a += f.accuracy; }
  const n = feedbacks.length;
  return { quality: Math.round(q / n), timeliness: Math.round(t / n), accuracy: Math.round(a / n) };
}

export function timeAgo(ts: bigint | number | string): string {
  const nowMs = Date.now();
  let tsMs: number;
  if (typeof ts === 'string') {
    tsMs = new Date(ts).getTime();
  } else {
    const n = Number(ts);
    tsMs = n < 1e12 ? n * 1000 : n;
  }
  const seconds = Math.floor((nowMs - tsMs) / 1000);
  if (seconds < 60) return 'just now';
  if (seconds < 3600) return `${Math.floor(seconds / 60)}m ago`;
  if (seconds < 86400) return `${Math.floor(seconds / 3600)}h ago`;
  if (seconds < 2592000) return `${Math.floor(seconds / 86400)}d ago`;
  return new Date(tsMs).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}
