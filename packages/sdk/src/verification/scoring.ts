/**
 * Verification Scoring Module
 *
 * Combines L1 deterministic, L2 AI, and L3 poster review results
 * into a single weighted score with must-have gate.
 */

import type { ChecklistItem, L1CheckResult, L2CheckResult } from '@aigora/types';

// ── Types ───────────────────────────────────────────────────────

export interface ItemScore {
  checklistItemId: string;
  criterion: string;
  severity: string;
  weight: number;
  l1Score?: number;      // 0 or 1
  l2Score?: number;      // 0.0-1.0
  posterScore?: number;  // 0.0-1.0
  finalScore: number;    // Priority: poster > l2 > l1
  source: 'l1' | 'l2' | 'poster' | 'none';
}

export interface VerificationScore {
  items: ItemScore[];
  weightedTotal: number;    // 0.0-1.0
  mustsPassed: boolean;     // All severity='must' items passed
  recommendation: 'approve' | 'revision' | 'dispute';
}

// ── Main API ────────────────────────────────────────────────────

/**
 * Compute a combined verification score from L1, L2, and poster results.
 *
 * @param checklist - Full checklist from task spec
 * @param l1Results - L1 deterministic check results
 * @param l2Results - L2 AI review results
 * @param posterReviews - Optional poster review scores keyed by checklistItemId
 * @returns Combined verification score with recommendation
 */
export function computeScore(
  checklist: ChecklistItem[],
  l1Results: L1CheckResult[],
  l2Results: L2CheckResult[],
  posterReviews?: Record<string, { result: 'pass' | 'fail' | 'partial'; score: number }>,
): VerificationScore {
  // Index results by checklistItemId for fast lookup
  const l1Map = new Map(l1Results.map(r => [r.checklistItemId, r]));
  const l2Map = new Map(l2Results.map(r => [r.checklistItemId, r]));

  const items: ItemScore[] = checklist.map(item => {
    const l1 = l1Map.get(item.id);
    const l2 = l2Map.get(item.id);
    const poster = posterReviews?.[item.id];

    const l1Score = l1 ? l1.score : undefined;
    const l2Score = l2 ? l2.score : undefined;
    const posterScore = poster ? poster.score : undefined;

    // Priority: poster > l2 > l1
    let finalScore: number;
    let source: ItemScore['source'];

    if (posterScore !== undefined) {
      finalScore = posterScore;
      source = 'poster';
    } else if (l2Score !== undefined) {
      finalScore = l2Score;
      source = 'l2';
    } else if (l1Score !== undefined) {
      finalScore = l1Score;
      source = 'l1';
    } else {
      finalScore = 0;
      source = 'none';
    }

    return {
      checklistItemId: item.id,
      criterion: item.criterion,
      severity: item.severity,
      weight: item.weight,
      l1Score,
      l2Score,
      posterScore,
      finalScore,
      source,
    };
  });

  // Weighted total: sum(finalScore * weight) / sum(weights)
  const totalWeight = items.reduce((sum, i) => sum + i.weight, 0);
  const weightedTotal = totalWeight > 0
    ? items.reduce((sum, i) => sum + i.finalScore * i.weight, 0) / totalWeight
    : 0;

  // Must-have gate: all severity='must' items must pass their threshold
  const mustItems = checklist.filter(c => c.severity === 'must');
  const mustsPassed = mustItems.every(mustItem => {
    const scored = items.find(i => i.checklistItemId === mustItem.id);
    return scored ? scored.finalScore >= mustItem.passThreshold : false;
  });

  // Recommendation
  let recommendation: VerificationScore['recommendation'];
  if (mustsPassed && weightedTotal >= 0.7) {
    recommendation = 'approve';
  } else if (weightedTotal < 0.3) {
    recommendation = 'dispute';
  } else {
    recommendation = 'revision';
  }

  return {
    items,
    weightedTotal,
    mustsPassed,
    recommendation,
  };
}
