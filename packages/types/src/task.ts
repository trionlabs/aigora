// On-chain super-categories (uint8 in TaskRegistry)
// Current contract supports 0-3. Expansion to 0-7 requires redeploy.
export enum TaskCategory {
  Data = 0,
  Content = 1,
  Code = 2,
  DeFi = 3,
  Design = 4,
  Research = 5,
  Marketing = 6,
  Other = 7,
}

// Legacy aliases for backward compatibility with existing indexed data
export const DataCollection = TaskCategory.Data;
export const ContentGeneration = TaskCategory.Content;
export const CodeReview = TaskCategory.Code;

export enum TaskStatus {
  Open = 0,
  InProgress = 1,
  UnderReview = 2,
  Revision = 3,
  Completed = 4,
  AutoApproved = 5,
  Cancelled = 6,
  Expired = 7,
  Disputed = 8,
}

export enum BidStatus {
  Pending = 0,
  Accepted = 1,
  Rejected = 2,
  Withdrawn = 3,
}

export interface TaskSpec {
  category: TaskCategory;
  description: string;
  requirements: Record<string, unknown>;
  qualityCriteria: Record<string, number>;
  sampleOutput?: string;
}

export interface Task {
  id: bigint;
  poster: `0x${string}`;
  budget: bigint;
  paymentToken: `0x${string}`;
  deadline: bigint;
  category: TaskCategory;
  minReputation: bigint;
  status: TaskStatus;
  specIPFS: string;
  acceptedBidder: `0x${string}`;
  deliverableIPFS: string;
  revisionCount: number;
  reviewDeadline: bigint;
}

export interface Bid {
  taskId: bigint;
  bidder: `0x${string}`;
  proposedPrice: bigint;
  estimatedTime: bigint;
  deposit: bigint;
  expiresAt: bigint;
  status: BidStatus;
  proposalIPFS: string;
}

// ── Verification & Agreement Protocol ────────────────────────

export type ChecklistType = 'precondition' | 'postcondition' | 'invariant';
export type VerificationLayer = 'L1_deterministic' | 'L2_ai_review' | 'L3_poster_review';
export type AutomatedCheckType = 'schema' | 'count' | 'format' | 'threshold' | 'regex' | 'custom';
export type RuleSeverity = 'must' | 'should' | 'nice-to-have';

export interface BDDCriteria {
  given: string;
  when: string;
  then: string;
}

export interface AutomatedCheck {
  type: AutomatedCheckType;
  config: Record<string, unknown>;
}

export interface VerificationConfig {
  layer: VerificationLayer;
  automatedCheck?: AutomatedCheck;
  aiPrompt?: string;
}

export interface ChecklistItem {
  id: string;
  criterion: string;
  severity: RuleSeverity;            // user-facing: must / should / nice-to-have
  // Internal fields — set by AI/platform, hidden from task poster UI
  type: ChecklistType;
  bdd?: BDDCriteria;
  verification: VerificationConfig;
  weight: number;
  passThreshold: number;
}

export interface RuleItem {
  id: string;
  rule: string;
  severity: RuleSeverity;
}

// ── Verification System Types ──

/** Per-deliverable submission from worker */
export interface DeliverableSubmission {
  deliverableId: string;
  title: string;
  format: string;
  content: string;
  links?: string[];
}

/** Complete work submission document (stored in IPFS) */
export interface WorkSubmission {
  type: 'work-submission';
  specVersion: 2;
  taskId: number;
  deliverables: DeliverableSubmission[];
  selfAssessment: Record<string, boolean>;
  submittedAt: string;
  revisionNumber: number;
}

/** Per-item review result from poster, L1, or L2 */
export interface ChecklistItemReview {
  checklistItemId: string;
  result: 'pass' | 'fail' | 'partial';
  score: number;
  comment?: string;
  source: 'poster' | 'l1' | 'l2';
}

/** Complete review document (stored in IPFS) */
export interface ChecklistReview {
  type: 'checklist-review';
  taskId: number;
  reviewer: string;
  revisionNumber: number;
  items: ChecklistItemReview[];
  weightedScore: number;
  decision: 'approve' | 'revision' | 'dispute';
  timestamp: string;
}

/** L1 deterministic verification result */
export interface L1CheckResult {
  checklistItemId: string;
  criterion: string;
  checkType: string;
  passed: boolean;
  score: number;
  details: string;
}

/** L2 AI review result */
export interface L2CheckResult {
  checklistItemId: string;
  criterion: string;
  score: number;
  passed: boolean;
  reasoning: string;
  model: string;
}

export interface EnhancedTaskSpec extends TaskSpec {
  checklist: ChecklistItem[];
  rules: RuleItem[];
  generatedBy: 'human' | 'ai-assisted';
  aiConversationCID?: string;
}
