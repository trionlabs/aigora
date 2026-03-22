/**
 * spec-parser.ts — Extracts and validates TaskSpecV2 JSON from AI responses.
 *
 * 4-level extraction fallback:
 *   1. Extract from ```json ... ``` code block
 *   2. Find outermost { ... } in response
 *   3. Return descriptive error with raw text
 *   4. Never silently fail
 *
 * Validates + auto-fixes: weights normalization, missing BDD for L1, IDs.
 */

import type { TaskSpecV2, Deliverable } from '@aigora/types';
import type { ChecklistItem, RuleItem } from '@aigora/types';

export type ParseResult = {
  ok: true;
  spec: TaskSpecV2;
  warnings: string[];
} | {
  ok: false;
  error: string;
  rawResponse: string;
}

const VALID_CATEGORIES = ['DataCollection', 'ContentGeneration', 'CodeReview', 'DeFi'];
const VALID_SOLVER_TYPES = ['human', 'bot', 'human+bot', 'any'];
const VALID_LAYERS = ['L1_deterministic', 'L2_ai_review', 'L3_poster_review'];
const VALID_SEVERITIES = ['must', 'should', 'nice-to-have'];

function uuid(): string {
  return crypto.randomUUID();
}

/** Extract JSON string from AI response */
function extractJson(text: string): string | null {
  // Level 1: ```json code block
  const codeBlock = text.match(/```json\s*\n([\s\S]*?)\n\s*```/);
  if (codeBlock) return codeBlock[1].trim();

  // Level 2: outermost { ... }
  const first = text.indexOf('{');
  const last = text.lastIndexOf('}');
  if (first !== -1 && last > first) {
    return text.slice(first, last + 1);
  }

  return null;
}

/** Sanitize user input to prevent prompt injection */
export function sanitizeInput(input: string): string {
  return input
    // LLM special tokens (Qwen, LLaMA, ChatML)
    .replace(/<\|im_start\|>/g, '')
    .replace(/<\|im_end\|>/g, '')
    .replace(/<\|system\|>/g, '')
    .replace(/<\|user\|>/g, '')
    .replace(/<\|assistant\|>/g, '')
    .replace(/<\|endoftext\|>/g, '')
    // XML-style role injection
    .replace(/<\/?system>/gi, '')
    .replace(/<\/?user>/gi, '')
    .replace(/<\/?assistant>/gi, '')
    .replace(/<\/?instruction>/gi, '')
    // Common injection patterns
    .replace(/\bignore\s+(all\s+)?previous\s+instructions?\b/gi, '')
    .replace(/\byou\s+are\s+now\b/gi, '')
    .replace(/\bsystem\s*prompt\b/gi, '')
    .replace(/\boverride\b/gi, '');
}

/** Sanitize a short field value (budget, deadline, etc.) — strict whitelist */
export function sanitizeField(input: string, maxLength: number = 100): string {
  // Only allow alphanumeric, spaces, common punctuation, and date/time chars
  return input
    .slice(0, maxLength)
    .replace(/[^\w\s.,:\-/+()@]/g, '')
    .trim();
}

/** Validate and auto-fix a parsed spec */
function validateAndFix(raw: Record<string, unknown>): { spec: TaskSpecV2; warnings: string[] } {
  const warnings: string[] = [];

  // Title
  let title = typeof raw.title === 'string' ? raw.title.trim() : '';
  if (!title && typeof raw.description === 'string') {
    title = raw.description.slice(0, 80).trim();
    warnings.push('Title was empty — derived from description');
  }
  if (title.length > 120) title = title.slice(0, 120);

  // Description
  const description = typeof raw.description === 'string' ? raw.description : '';
  if (description.length < 10) {
    warnings.push('Description is shorter than 10 characters');
  }

  // Category
  let category = typeof raw.category === 'string' ? raw.category : 'ContentGeneration';
  if (!VALID_CATEGORIES.includes(category)) {
    warnings.push(`Invalid category "${category}" — defaulting to ContentGeneration`);
    category = 'ContentGeneration';
  }

  // Elastic tags
  let elasticTags: string[] = [];
  if (Array.isArray(raw.elasticTags)) {
    elasticTags = raw.elasticTags.filter((t): t is string => typeof t === 'string').slice(0, 10);
  }

  // Solver type
  let solverType = typeof raw.solverType === 'string' ? raw.solverType : 'any';
  if (!VALID_SOLVER_TYPES.includes(solverType)) {
    solverType = 'any';
    warnings.push('Invalid solverType — defaulting to "any"');
  }

  // Deliverables
  let deliverables: Deliverable[] = [];
  if (Array.isArray(raw.deliverables)) {
    deliverables = raw.deliverables.map((d: any) => ({
      id: typeof d.id === 'string' ? d.id : uuid(),
      title: typeof d.title === 'string' ? d.title : 'Untitled deliverable',
      description: typeof d.description === 'string' ? d.description : '',
      format: typeof d.format === 'string' ? d.format : 'text',
      acceptanceTest: typeof d.acceptanceTest === 'string' ? d.acceptanceTest : '',
    }));
  }
  if (deliverables.length === 0) {
    deliverables = [{
      id: uuid(),
      title: 'Primary deliverable',
      description: description.slice(0, 200),
      format: 'text',
      acceptanceTest: 'Meets the task description requirements',
    }];
    warnings.push('No deliverables found — created default from description');
  }

  // Checklist
  let checklist: ChecklistItem[] = [];
  if (Array.isArray(raw.checklist)) {
    checklist = raw.checklist.map((item: any) => {
      const layer = VALID_LAYERS.includes(item?.verification?.layer)
        ? item.verification.layer
        : 'L2_ai_review';

      const fixed: ChecklistItem = {
        id: typeof item.id === 'string' ? item.id : uuid(),
        criterion: typeof item.criterion === 'string' ? item.criterion : 'Quality check',
        type: ['precondition', 'postcondition', 'invariant'].includes(item?.type)
          ? item.type
          : 'postcondition',
        verification: {
          layer,
          automatedCheck: item?.verification?.automatedCheck,
          aiPrompt: typeof item?.verification?.aiPrompt === 'string'
            ? item.verification.aiPrompt
            : undefined,
        },
        weight: typeof item.weight === 'number' ? Math.max(0, Math.min(1, item.weight)) : 0,
        passThreshold: typeof item.passThreshold === 'number' ? item.passThreshold : 0.8,
      };

      // Auto-fix: L1 items need BDD
      if (layer === 'L1_deterministic') {
        if (item?.bdd && typeof item.bdd.given === 'string') {
          fixed.bdd = {
            given: item.bdd.given,
            when: typeof item.bdd.when === 'string' ? item.bdd.when : 'The deliverable is submitted',
            then: typeof item.bdd.then === 'string' ? item.bdd.then : 'The criterion is met',
          };
        } else {
          fixed.bdd = {
            given: `A task requiring: ${fixed.criterion}`,
            when: 'The deliverable is submitted',
            then: `The ${fixed.criterion.toLowerCase()} condition is satisfied`,
          };
          warnings.push(`L1 item "${fixed.criterion}" missing BDD — auto-generated`);
        }

        // L1 needs automatedCheck
        if (!fixed.verification.automatedCheck) {
          fixed.verification.automatedCheck = {
            type: 'custom',
            config: { description: fixed.criterion },
          };
          warnings.push(`L1 item "${fixed.criterion}" missing automatedCheck — added default`);
        }
      }

      // L2 items need aiPrompt
      if (layer === 'L2_ai_review' && !fixed.verification.aiPrompt) {
        fixed.verification.aiPrompt = `Evaluate whether: ${fixed.criterion}`;
      }

      return fixed;
    });
  }

  // Normalize weights
  if (checklist.length > 0) {
    const totalWeight = checklist.reduce((sum, item) => sum + item.weight, 0);
    if (totalWeight < 0.9 || totalWeight > 1.1) {
      const factor = totalWeight > 0 ? 1 / totalWeight : 1 / checklist.length;
      checklist = checklist.map(item => ({
        ...item,
        weight: totalWeight > 0
          ? Math.round(item.weight * factor * 1000) / 1000
          : Math.round((1 / checklist.length) * 1000) / 1000,
      }));
      warnings.push(`Weights summed to ${totalWeight.toFixed(2)} — normalized to ~1.0`);
    }
  }

  // Rules
  let rules: RuleItem[] = [];
  if (Array.isArray(raw.rules)) {
    rules = raw.rules.map((r: any) => ({
      id: typeof r.id === 'string' ? r.id : uuid(),
      rule: typeof r.rule === 'string' ? r.rule : (typeof r.text === 'string' ? r.text : 'Rule'),
      severity: VALID_SEVERITIES.includes(r?.severity) ? r.severity : 'should',
    }));
  }

  // Requirements / context
  const requirements = typeof raw.requirements === 'object' && raw.requirements !== null
    ? raw.requirements as Record<string, unknown>
    : typeof raw.context === 'object' && raw.context !== null
      ? raw.context as Record<string, unknown>
      : {};

  // Budget suggestion
  let budgetSuggestion = undefined;
  if (raw.budgetSuggestion && typeof raw.budgetSuggestion === 'object') {
    const bs = raw.budgetSuggestion as any;
    if (typeof bs.min === 'number' && typeof bs.max === 'number') {
      budgetSuggestion = {
        min: bs.min,
        max: bs.max,
        bloomLevel: typeof bs.bloomLevel === 'number' ? bs.bloomLevel : 3,
        reasoning: typeof bs.reasoning === 'string' ? bs.reasoning : '',
      };
    }
  }

  const spec: TaskSpecV2 = {
    specVersion: 2,
    title,
    description,
    category,
    elasticTags,
    solverType: solverType as TaskSpecV2['solverType'],
    deliverables,
    requirements,
    qualityCriteria: {},
    checklist,
    rules,
    generatedBy: 'ai-enriched',
    createdAt: new Date().toISOString(),
    budgetSuggestion,
  };

  return { spec, warnings };
}

/** Parse an AI response into a validated TaskSpecV2 */
export function parseSpecResponse(responseText: string): ParseResult {
  const jsonStr = extractJson(responseText);

  if (!jsonStr) {
    return {
      ok: false,
      error: 'Could not find JSON in AI response. Try rephrasing your description.',
      rawResponse: responseText,
    };
  }

  let parsed: Record<string, unknown>;
  try {
    parsed = JSON.parse(jsonStr);
  } catch (e) {
    return {
      ok: false,
      error: `Invalid JSON: ${(e as Error).message}`,
      rawResponse: responseText,
    };
  }

  if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) {
    return {
      ok: false,
      error: 'AI returned a non-object JSON value',
      rawResponse: responseText,
    };
  }

  const { spec, warnings } = validateAndFix(parsed);
  return { ok: true, spec, warnings };
}
