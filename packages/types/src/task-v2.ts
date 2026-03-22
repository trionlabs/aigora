import type { ChecklistItem, RuleItem } from './task';

// ── TaskSpecV2 — IPFS payload for new conversational task creation ──

export interface Deliverable {
  id: string;
  title: string;
  description: string;
  format: string;
  acceptanceTest: string;
}

export interface BudgetSuggestion {
  min: number;
  max: number;
  bloomLevel: number;
  reasoning: string;
}

export interface TaskSpecV2 {
  specVersion: 2;

  // Core
  title: string;
  description: string;
  category: string;

  // New fields
  elasticTags: string[];
  solverType: 'human' | 'bot' | 'human+bot' | 'any';
  deliverables: Deliverable[];

  // Carried from v1
  requirements: Record<string, unknown>;
  qualityCriteria: Record<string, number>;
  checklist: ChecklistItem[];
  rules: RuleItem[];

  // Provenance
  generatedBy: 'ai-enriched' | 'ai-conversational' | 'human';
  conversationHash?: string;
  aiModel?: string;
  createdAt: string;

  // AI advisory (not stored on-chain)
  budgetSuggestion?: BudgetSuggestion;
}

// ── Chat message format (transport-agnostic for XMTP migration) ──

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant' | 'system';
  content: string;
  timestamp: string;
  metadata?: {
    type?: 'question' | 'proposal' | 'edit' | 'confirmation';
    specJson?: string;
  };
}

// ── Draft state for the create page ──

export interface TaskDraft {
  title: string;
  description: string;
  budget: string;
  deadline: string;
  minReputation: number;
  solverType: 'human' | 'bot' | 'human+bot' | 'any';
  onChainCategory: number | null;
  elasticTags: string[];
  deliverables: Deliverable[];
  checklist: ChecklistItem[];
  rules: RuleItem[];
  context: Record<string, unknown>;
  generatedBy: 'ai-enriched' | 'ai-conversational' | 'human';
}

export function defaultDraft(): TaskDraft {
  return {
    title: '',
    description: '',
    budget: '',
    deadline: '',
    minReputation: 0,
    solverType: 'any',
    onChainCategory: null,
    elasticTags: [],
    deliverables: [],
    checklist: [],
    rules: [],
    context: {},
    generatedBy: 'human',
  };
}

// ── On-chain super-categories (8 broad groups) ──

export const SUPER_CATEGORY_NAMES = [
  'Data', 'Content', 'Code', 'DeFi', 'Design', 'Research', 'Marketing', 'Other',
] as const;
export type SuperCategoryName = typeof SUPER_CATEGORY_NAMES[number];

// ── Off-chain sub-categories (33 specific types) ──

export const SUB_CATEGORIES: Record<SuperCategoryName, readonly string[]> = {
  Data: ['DataScraping', 'DataCleaning', 'DataLabeling', 'APIIntegration', 'DataAnalysis'],
  Content: ['BlogPost', 'TechnicalDocs', 'Translation', 'Copywriting', 'SocialMedia', 'Newsletter'],
  Code: ['SecurityAudit', 'CodeReview', 'BugFix', 'SmartContract', 'Frontend', 'Backend'],
  DeFi: ['Swap', 'LiquidityProvision', 'YieldStrategy', 'BridgeOp', 'Staking'],
  Design: ['UIDesign', 'LogoDesign', 'Wireframing', 'Branding', 'Illustration'],
  Research: ['MarketResearch', 'CompetitorAnalysis', 'TechResearch', 'Benchmarking', 'Survey'],
  Marketing: ['SEO', 'CommunityManagement', 'GrowthHacking', 'Analytics', 'ContentDistribution'],
  Other: ['Custom', 'MultiCategory', 'Experimental'],
} as const;

export type SubCategoryName = typeof SUB_CATEGORIES[SuperCategoryName][number];

// All sub-category names flattened
export const ALL_SUB_CATEGORIES: string[] = Object.values(SUB_CATEGORIES).flat();

// Valid solver types (matches TaskSpecV2.solverType union)
export const VALID_SOLVER_TYPES = ['human', 'bot', 'human+bot', 'any'] as const;

// Legacy category names accepted for backward compatibility
export const LEGACY_CATEGORY_NAMES = ['DataCollection', 'ContentGeneration', 'CodeReview'] as const;

// All valid category names for server-side validation
export const ALL_VALID_CATEGORIES: readonly string[] = [
  ...SUPER_CATEGORY_NAMES, ...ALL_SUB_CATEGORIES, ...LEGACY_CATEGORY_NAMES,
];

// ── Category mapping helpers ──

// Legacy 4-name array for backward compat with existing contract (0-3 only)
export const CATEGORY_NAMES = SUPER_CATEGORY_NAMES;
export type CategoryName = SuperCategoryName;

export function categoryNameToIndex(name: string): number {
  // Try super-category first
  const superIdx = SUPER_CATEGORY_NAMES.indexOf(name as SuperCategoryName);
  if (superIdx !== -1) return superIdx;

  // Try sub-category → resolve to parent super-category
  for (const [superName, subs] of Object.entries(SUB_CATEGORIES)) {
    if ((subs as readonly string[]).includes(name)) {
      return SUPER_CATEGORY_NAMES.indexOf(superName as SuperCategoryName);
    }
  }

  // Legacy names
  const legacy: Record<string, number> = {
    DataCollection: 0, ContentGeneration: 1, CodeReview: 2,
  };
  if (name in legacy) return legacy[name];

  return 1; // default to Content
}

export function categoryIndexToName(index: number): SuperCategoryName {
  return SUPER_CATEGORY_NAMES[index] ?? 'Content';
}

export function superCategoryForSub(subCategory: string): SuperCategoryName {
  for (const [superName, subs] of Object.entries(SUB_CATEGORIES)) {
    if ((subs as readonly string[]).includes(subCategory)) {
      return superName as SuperCategoryName;
    }
  }
  return 'Other';
}
