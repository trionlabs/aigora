import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import {
  addr,
  timeAgo,
  avgFeedbackScores,
  categoryLabel,
  statusLabel,
  budgetRange,
} from './utils.js';

// ---------------------------------------------------------------------------
// addr
// ---------------------------------------------------------------------------
describe('addr()', () => {
  it('returns em-dash for empty string', () => {
    expect(addr('')).toBe('—');
  });

  it('returns em-dash for zero address', () => {
    expect(addr('0x0000000000000000000000000000000000000000')).toBe('—');
  });

  it('truncates a normal address to first 6 + ellipsis + last 4 chars', () => {
    const address = '0xAbCdEf1234567890abcdef1234567890ABCD1234';
    expect(addr(address)).toBe('0xAbCd…1234');
  });

  it('handles a short but non-zero address', () => {
    const address = '0x1234567890abcdef';
    expect(addr(address)).toBe('0x1234…cdef');
  });
});

// ---------------------------------------------------------------------------
// timeAgo
// ---------------------------------------------------------------------------
describe('timeAgo()', () => {
  let now: number;

  beforeEach(() => {
    now = Date.now();
    vi.spyOn(Date, 'now').mockReturnValue(now);
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('returns "just now" for timestamps within the last 59 seconds', () => {
    const ts = Math.floor((now - 30_000) / 1000); // 30 seconds ago (Unix seconds)
    expect(timeAgo(ts)).toBe('just now');
  });

  it('returns "Xm ago" for timestamps a few minutes ago', () => {
    const ts = Math.floor((now - 5 * 60_000) / 1000); // 5 minutes ago
    expect(timeAgo(ts)).toBe('5m ago');
  });

  it('returns "Xh ago" for timestamps a few hours ago', () => {
    const ts = Math.floor((now - 3 * 3600_000) / 1000); // 3 hours ago
    expect(timeAgo(ts)).toBe('3h ago');
  });

  it('returns "Xd ago" for timestamps a few days ago', () => {
    const ts = Math.floor((now - 4 * 86400_000) / 1000); // 4 days ago
    expect(timeAgo(ts)).toBe('4d ago');
  });

  it('accepts a bigint Unix-seconds timestamp', () => {
    const ts = BigInt(Math.floor((now - 10_000) / 1000)); // 10 seconds ago
    expect(timeAgo(ts)).toBe('just now');
  });

  it('accepts an ISO string timestamp', () => {
    const tsMs = now - 2 * 60_000; // 2 minutes ago
    const iso = new Date(tsMs).toISOString();
    expect(timeAgo(iso)).toBe('2m ago');
  });

  it('accepts a millisecond number (>= 1e12) directly', () => {
    const tsMs = now - 90_000; // 90 seconds ago → 1m ago
    // tsMs is already >= 1e12 in practice (current epoch is ~1.7e12)
    expect(timeAgo(tsMs)).toBe('1m ago');
  });
});

// ---------------------------------------------------------------------------
// avgFeedbackScores
// ---------------------------------------------------------------------------
describe('avgFeedbackScores()', () => {
  it('returns zeros for an empty array', () => {
    expect(avgFeedbackScores([])).toEqual({ quality: 0, timeliness: 0, accuracy: 0 });
  });

  it('returns the values unchanged for a single feedback entry', () => {
    const result = avgFeedbackScores([{ quality: 4, timeliness: 5, accuracy: 3 }]);
    expect(result).toEqual({ quality: 4, timeliness: 5, accuracy: 3 });
  });

  it('computes rounded averages across multiple feedbacks', () => {
    const feedbacks = [
      { quality: 4, timeliness: 3, accuracy: 5 },
      { quality: 3, timeliness: 4, accuracy: 4 },
      { quality: 5, timeliness: 5, accuracy: 4 },
    ];
    // quality: (4+3+5)/3 = 4, timeliness: (3+4+5)/3 = 4, accuracy: (5+4+4)/3 ≈ 4.33 → rounds to 4
    expect(avgFeedbackScores(feedbacks)).toEqual({ quality: 4, timeliness: 4, accuracy: 4 });
  });

  it('rounds 0.5 up via Math.round', () => {
    const feedbacks = [
      { quality: 1, timeliness: 1, accuracy: 1 },
      { quality: 2, timeliness: 2, accuracy: 2 },
    ];
    // each average = 1.5 → Math.round(1.5) = 2
    expect(avgFeedbackScores(feedbacks)).toEqual({ quality: 2, timeliness: 2, accuracy: 2 });
  });
});

// ---------------------------------------------------------------------------
// categoryLabel
// ---------------------------------------------------------------------------
describe('categoryLabel', () => {
  it('defines all 8 categories (0–7)', () => {
    const expected: Record<number, string> = {
      0: 'data',
      1: 'content',
      2: 'code',
      3: 'defi',
      4: 'design',
      5: 'research',
      6: 'marketing',
      7: 'other',
    };
    expect(categoryLabel).toEqual(expected);
  });

  it('has exactly 8 entries', () => {
    expect(Object.keys(categoryLabel)).toHaveLength(8);
  });
});

// ---------------------------------------------------------------------------
// statusLabel
// ---------------------------------------------------------------------------
describe('statusLabel', () => {
  it('defines all 9 statuses (0–8)', () => {
    const expected: Record<number, string> = {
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
    expect(statusLabel).toEqual(expected);
  });

  it('has exactly 9 entries', () => {
    expect(Object.keys(statusLabel)).toHaveLength(9);
  });
});

// ---------------------------------------------------------------------------
// budgetRange
// ---------------------------------------------------------------------------
describe('budgetRange()', () => {
  it('returns empty string for null/undefined input', () => {
    expect(budgetRange(null as unknown as any[])).toBe('');
  });

  it('returns empty string for an empty array', () => {
    expect(budgetRange([])).toBe('');
  });

  it('returns empty string when all bids have non-numeric proposedPrice', () => {
    expect(budgetRange([{ proposedPrice: 'abc' }, { proposedPrice: '' }])).toBe('');
  });

  it('returns a single price when all bids have the same price', () => {
    const bids = [{ proposedPrice: '100' }, { proposedPrice: '100' }];
    expect(budgetRange(bids)).toBe('$100');
  });

  it('returns a range string when bids have different prices', () => {
    const bids = [
      { proposedPrice: '50' },
      { proposedPrice: '200' },
      { proposedPrice: '125' },
    ];
    expect(budgetRange(bids)).toBe('$50–$200');
  });

  it('returns a single price for a single bid', () => {
    expect(budgetRange([{ proposedPrice: '75.6' }])).toBe('$76');
  });
});
