/**
 * L1 Deterministic Verification Engine
 *
 * Runs automated checks against task deliverables using the checklist's
 * verification config. Each ChecklistItem with layer='L1_deterministic'
 * is evaluated by the matching check runner (schema, count, format, etc.).
 *
 * Design: SDK-first — agents import and run locally, web app wraps via API.
 */

import type {
  ChecklistItem,
  AutomatedCheckType,
  L1CheckResult,
  WorkSubmission,
} from '@aigora/types';

// ── Check Runner Interface ──────────────────────────────────────

type CheckRunner = (
  content: unknown,
  config: Record<string, unknown>,
) => { passed: boolean; details: string };

// ── Individual Check Runners ────────────────────────────────────

function runSchemaCheck(content: unknown, config: Record<string, unknown>): { passed: boolean; details: string } {
  if (typeof content !== 'object' || content === null) {
    return { passed: false, details: 'Content is not a valid JSON object' };
  }

  const obj = content as Record<string, unknown>;

  // Check required fields
  const required = config.requiredFields as string[] | undefined;
  if (required && Array.isArray(required)) {
    const missing = required.filter(f => !(f in obj) || obj[f] === undefined);
    if (missing.length > 0) {
      return { passed: false, details: `Missing required fields: ${missing.join(', ')}` };
    }
  }

  // Check nulls
  if (config.checkNulls) {
    const nullFields = Object.entries(obj)
      .filter(([, v]) => v === null || v === undefined)
      .map(([k]) => k);
    if (nullFields.length > 0) {
      return { passed: false, details: `Null values in fields: ${nullFields.join(', ')}` };
    }
  }

  return { passed: true, details: 'Schema validation passed' };
}

function runCountCheck(content: unknown, config: Record<string, unknown>): { passed: boolean; details: string } {
  const field = (config.field as string) || 'items';
  const operator = (config.operator as string) || 'gte';
  const target = Number(config.target ?? config.min ?? 0);
  const max = Number(config.max ?? Infinity);

  let count = 0;

  if (field === 'rows' || field === 'items') {
    if (Array.isArray(content)) {
      count = content.length;
    } else if (typeof content === 'string') {
      // CSV-like: count non-empty lines
      count = content.split('\n').filter(l => l.trim()).length;
    }
  } else if (field === 'words') {
    const text = typeof content === 'string' ? content : JSON.stringify(content);
    count = text.split(/\s+/).filter(Boolean).length;
  } else if (field === 'chars') {
    const text = typeof content === 'string' ? content : JSON.stringify(content);
    count = text.length;
  }

  let passed = false;
  switch (operator) {
    case 'gte': passed = count >= target; break;
    case 'lte': passed = count <= target; break;
    case 'eq': passed = count === target; break;
    case 'between': passed = count >= target && count <= max; break;
    default: passed = count >= target;
  }

  return {
    passed,
    details: `${field} count: ${count} (expected ${operator} ${target}${operator === 'between' ? `-${max}` : ''})`,
  };
}

function runFormatCheck(content: unknown, config: Record<string, unknown>): { passed: boolean; details: string } {
  const expectedFormat = config.format as string | undefined;
  const text = typeof content === 'string' ? content : '';

  if (!expectedFormat || expectedFormat === 'json') {
    try {
      if (typeof content === 'object') return { passed: true, details: 'Valid JSON object' };
      JSON.parse(text);
      return { passed: true, details: 'Valid JSON' };
    } catch {
      if (expectedFormat === 'json') return { passed: false, details: 'Invalid JSON format' };
    }
  }

  if (!expectedFormat || expectedFormat === 'csv') {
    const lines = text.split('\n').filter(l => l.trim());
    if (lines.length >= 2 && lines[0].includes(',')) {
      return { passed: true, details: `Valid CSV (${lines.length} rows)` };
    }
    if (expectedFormat === 'csv') return { passed: false, details: 'Invalid CSV format' };
  }

  if (!expectedFormat || expectedFormat === 'markdown') {
    if (text.includes('#') || text.includes('**') || text.includes('- ')) {
      return { passed: true, details: 'Valid markdown' };
    }
    if (expectedFormat === 'markdown') return { passed: false, details: 'No markdown structure detected' };
  }

  // Fallback: content exists and is non-empty
  if (text.length > 0) return { passed: true, details: 'Content present' };
  return { passed: false, details: 'Empty content' };
}

function runThresholdCheck(content: unknown, config: Record<string, unknown>): { passed: boolean; details: string } {
  const fields = config.fields as string[] | undefined;
  const limits = config.limits as Record<string, { min?: number; max?: number }> | undefined;

  if (!fields || !limits || typeof content !== 'object' || content === null) {
    return { passed: false, details: 'Missing threshold config or non-object content' };
  }

  const obj = content as Record<string, unknown>;
  const failures: string[] = [];

  for (const field of fields) {
    const val = Number(obj[field]);
    const lim = limits[field];
    if (!lim) continue;
    if (isNaN(val)) { failures.push(`${field}: not a number`); continue; }
    if (lim.min !== undefined && val < lim.min) failures.push(`${field}: ${val} < min ${lim.min}`);
    if (lim.max !== undefined && val > lim.max) failures.push(`${field}: ${val} > max ${lim.max}`);
  }

  return {
    passed: failures.length === 0,
    details: failures.length === 0 ? 'All thresholds met' : failures.join('; '),
  };
}

const MAX_PATTERN_LENGTH = 500;
const MAX_TARGET_LENGTH = 100_000;

/**
 * Detect ReDoS-prone patterns: quantifier after a group that itself contains a quantifier.
 * Catches (a+)+, (a*)+, ((x+)*)  etc. — the classic exponential backtracking patterns.
 */
function hasNestedQuantifiers(pattern: string): boolean {
  // Heuristic: group containing a quantifier, followed by a quantifier
  return /\([^)]*[+*}][^)]*\)[+*?{]/.test(pattern);
}

function runRegexCheck(content: unknown, config: Record<string, unknown>): { passed: boolean; details: string } {
  const pattern = config.pattern as string | undefined;
  const field = config.field as string | undefined;

  if (!pattern) return { passed: false, details: 'No regex pattern configured' };

  // Cap pattern length
  if (pattern.length > MAX_PATTERN_LENGTH) {
    return { passed: false, details: `Regex pattern too long (${pattern.length} chars, max ${MAX_PATTERN_LENGTH})` };
  }

  // Reject known ReDoS patterns
  if (hasNestedQuantifiers(pattern)) {
    return { passed: false, details: 'Regex pattern rejected (nested quantifiers — potential ReDoS)' };
  }

  // Also reject adjacent quantifiers like a**b
  if (/[+*}]\s*[+*{]/.test(pattern)) {
    return { passed: false, details: 'Regex pattern rejected (adjacent quantifiers)' };
  }

  // Extract target text
  let target = '';
  if (field && typeof content === 'object' && content !== null) {
    target = String((content as Record<string, unknown>)[field] ?? '');
  } else if (typeof content === 'string') {
    target = content;
  } else {
    target = JSON.stringify(content);
  }

  // Cap target length — primary ReDoS defense (bounds worst-case runtime)
  if (target.length > MAX_TARGET_LENGTH) {
    return { passed: false, details: `Input too large for regex check (${target.length} chars, max ${MAX_TARGET_LENGTH})` };
  }

  try {
    const regex = new RegExp(pattern);
    const result = regex.test(target);

    return {
      passed: result,
      details: result ? `Pattern matched: ${pattern}` : `Pattern did not match: ${pattern}`,
    };
  } catch (e) {
    return { passed: false, details: `Invalid regex: ${(e as Error).message}` };
  }
}

function runCustomCheck(_content: unknown, config: Record<string, unknown>): { passed: boolean; details: string } {
  return {
    passed: true,
    details: config.description ? `Manual review needed: ${config.description}` : 'Requires manual review',
  };
}

// ── Runner Registry ─────────────────────────────────────────────

const CHECK_RUNNERS: Record<AutomatedCheckType, CheckRunner> = {
  schema: runSchemaCheck,
  count: runCountCheck,
  format: runFormatCheck,
  threshold: runThresholdCheck,
  regex: runRegexCheck,
  custom: runCustomCheck,
};

// ── Main API ────────────────────────────────────────────────────

/**
 * Run L1 deterministic checks on a work submission.
 *
 * @param checklist - Full checklist from task spec (filters to L1 items internally)
 * @param submission - Worker's submitted work (structured or plain text)
 * @returns Array of per-item L1 check results
 */
export function runL1Checks(
  checklist: ChecklistItem[],
  submission: WorkSubmission | { text: string },
): L1CheckResult[] {
  const l1Items = checklist.filter(
    item => item.verification?.layer === 'L1_deterministic' && item.verification.automatedCheck,
  );

  if (l1Items.length === 0) return [];

  // Parse deliverable content for checks
  const content = resolveContent(submission);

  return l1Items.map(item => {
    const check = item.verification.automatedCheck!;
    const runner = CHECK_RUNNERS[check.type] || CHECK_RUNNERS.custom;

    try {
      const result = runner(content, check.config);
      return {
        checklistItemId: item.id,
        criterion: item.criterion,
        checkType: check.type,
        passed: result.passed,
        score: result.passed ? 1 : 0,
        details: result.details,
      };
    } catch (e) {
      return {
        checklistItemId: item.id,
        criterion: item.criterion,
        checkType: check.type,
        passed: false,
        score: 0,
        details: `Check failed: ${(e as Error).message}`,
      };
    }
  });
}

/**
 * Resolve content from submission for L1 checks.
 * Tries JSON parse first, falls back to raw text.
 */
function resolveContent(submission: WorkSubmission | { text: string }): unknown {
  // Structured WorkSubmission: combine all deliverable contents
  if ('deliverables' in submission && Array.isArray(submission.deliverables)) {
    if (submission.deliverables.length === 1) {
      return tryParseJSON(submission.deliverables[0].content);
    }
    // Multiple deliverables: return array of parsed contents
    return submission.deliverables.map(d => tryParseJSON(d.content));
  }

  // Plain text submission
  if ('text' in submission && typeof submission.text === 'string') {
    return tryParseJSON(submission.text);
  }

  return null;
}

function tryParseJSON(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
}
