import { CONTRACTS, USDC_ADDRESS as _USDC, USDC_FEE_ADAPTER } from "$lib/network";

export const TASK_REGISTRY = CONTRACTS.taskRegistry;
export const IDENTITY_REGISTRY = CONTRACTS.identityRegistry;
export const USDC_ADDRESS = _USDC;

// Fee currency adapter for USDC on Celo (CIP-64)
export { USDC_FEE_ADAPTER };

// USDC has 6 decimals
export const USDC_DECIMALS = 6;

// Validation
export const MIN_BUDGET_USDC = 0.01;
export const MAX_BUDGET_USDC = 100_000;
export const MIN_DEADLINE_HOURS = 1;
export const MAX_DESCRIPTION_LENGTH = 5000;
export const MAX_WIZARD_MESSAGES = 10;

// Budget validation regex (no leading zeros, max 6 decimals)
export const BUDGET_REGEX = /^(?:0|[1-9]\d*)(?:\.\d{1,6})?$/;

// Protocol defaults (must match AigoraHub constructor args in deploy.ts)
export const DEFAULT_PLATFORM_FEE_BPS = 250; // 2.5%
export const DEFAULT_MAX_REVISIONS = 3;
export const DEFAULT_REVIEW_TIMEOUT = 86400; // 24 hours in seconds

// ABI fragments
export const ERC20_ABI = [
  {
    name: "approve",
    type: "function",
    stateMutability: "nonpayable",
    inputs: [
      { name: "spender", type: "address" },
      { name: "amount", type: "uint256" },
    ],
    outputs: [{ type: "bool" }],
  },
  {
    name: "balanceOf",
    type: "function",
    stateMutability: "view",
    inputs: [{ name: "account", type: "address" }],
    outputs: [{ type: "uint256" }],
  },
  {
    name: "allowance",
    type: "function",
    stateMutability: "view",
    inputs: [
      { name: "owner", type: "address" },
      { name: "spender", type: "address" },
    ],
    outputs: [{ type: "uint256" }],
  },
] as const;

export const TASK_REGISTRY_ABI = [
  {
    name: "postTask",
    type: "function",
    stateMutability: "nonpayable",
    inputs: [
      { name: "specIPFS", type: "string" },
      { name: "budget", type: "uint256" },
      { name: "deadline", type: "uint256" },
      { name: "category", type: "uint8" },
      { name: "minReputation", type: "uint256" },
      { name: "paymentToken", type: "address" },
    ],
    outputs: [{ type: "uint256" }],
  },
  {
    name: "hasAgentId",
    type: "function",
    stateMutability: "view",
    inputs: [{ name: "addr", type: "address" }],
    outputs: [{ type: "bool" }],
  },
  {
    name: "bid",
    type: "function",
    stateMutability: "nonpayable",
    inputs: [
      { name: "taskId", type: "uint256" },
      { name: "proposedPrice", type: "uint256" },
      { name: "estimatedTime", type: "uint256" },
      { name: "proposalIPFS", type: "string" },
    ],
    outputs: [],
  },
  {
    name: "acceptBid",
    type: "function",
    stateMutability: "nonpayable",
    inputs: [
      { name: "taskId", type: "uint256" },
      { name: "bidder", type: "address" },
    ],
    outputs: [],
  },
  {
    name: "submitWork",
    type: "function",
    stateMutability: "nonpayable",
    inputs: [
      { name: "taskId", type: "uint256" },
      { name: "deliverableIPFS", type: "string" },
    ],
    outputs: [],
  },
  {
    name: "approve",
    type: "function",
    stateMutability: "nonpayable",
    inputs: [{ name: "taskId", type: "uint256" }],
    outputs: [],
  },
  {
    name: "requestRevision",
    type: "function",
    stateMutability: "nonpayable",
    inputs: [
      { name: "taskId", type: "uint256" },
      { name: "feedbackIPFS", type: "string" },
    ],
    outputs: [],
  },
  {
    name: "cancel",
    type: "function",
    stateMutability: "nonpayable",
    inputs: [{ name: "taskId", type: "uint256" }],
    outputs: [],
  },
  {
    name: "disputeTask",
    type: "function",
    stateMutability: "nonpayable",
    inputs: [{ name: "taskId", type: "uint256" }],
    outputs: [],
  },
  {
    name: "withdrawBid",
    type: "function",
    stateMutability: "nonpayable",
    inputs: [{ name: "taskId", type: "uint256" }],
    outputs: [],
  },
  {
    name: "triggerAutoApprove",
    type: "function",
    stateMutability: "nonpayable",
    inputs: [{ name: "taskId", type: "uint256" }],
    outputs: [],
  },
  {
    name: "expireSubmission",
    type: "function",
    stateMutability: "nonpayable",
    inputs: [{ name: "taskId", type: "uint256" }],
    outputs: [],
  },
  {
    name: "bidDepositAmount",
    type: "function",
    stateMutability: "view",
    inputs: [],
    outputs: [{ type: "uint256" }],
  },
  {
    name: "hasBid",
    type: "function",
    stateMutability: "view",
    inputs: [
      { name: "taskId", type: "uint256" },
      { name: "bidder", type: "address" },
    ],
    outputs: [{ type: "bool" }],
  },
  {
    name: "getAgentId",
    type: "function",
    stateMutability: "view",
    inputs: [{ name: "addr", type: "address" }],
    outputs: [{ type: "uint256" }],
  },
  {
    name: "setAgentId",
    type: "function",
    stateMutability: "nonpayable",
    inputs: [{ name: "agentId", type: "uint256" }],
    outputs: [],
  },
] as const;

// ERC-8004 Identity Registry — agent profile management
export const AGENT_PROFILE_ABI = [
  {
    name: "register",
    type: "function",
    stateMutability: "nonpayable",
    inputs: [{ name: "agentURI", type: "string" }],
    outputs: [{ type: "uint256" }],
  },
  {
    name: "setAgentURI",
    type: "function",
    stateMutability: "nonpayable",
    inputs: [
      { name: "agentId", type: "uint256" },
      { name: "newURI", type: "string" },
    ],
    outputs: [],
  },
  {
    name: "tokenURI",
    type: "function",
    stateMutability: "view",
    inputs: [{ name: "tokenId", type: "uint256" }],
    outputs: [{ type: "string" }],
  },
  {
    name: "ownerOf",
    type: "function",
    stateMutability: "view",
    inputs: [{ name: "tokenId", type: "uint256" }],
    outputs: [{ type: "address" }],
  },
  {
    name: "getAgentWallet",
    type: "function",
    stateMutability: "view",
    inputs: [{ name: "agentId", type: "uint256" }],
    outputs: [{ type: "address" }],
  },
  {
    name: "isAuthorizedOrOwner",
    type: "function",
    stateMutability: "view",
    inputs: [
      { name: "spender", type: "address" },
      { name: "agentId", type: "uint256" },
    ],
    outputs: [{ type: "bool" }],
  },
] as const;

// ERC-8004 Identity Registry — address → agentId lookup
export const IDENTITY_LOOKUP_ABI = [
  {
    name: "getAgentId",
    type: "function",
    stateMutability: "view",
    inputs: [{ name: "owner", type: "address" }],
    outputs: [{ name: "", type: "uint256" }],
  },
] as const;

// ERC-8004 Reputation Registry — write + read
export const REPUTATION_REGISTRY_ABI = [
  {
    name: "giveFeedback",
    type: "function",
    stateMutability: "nonpayable",
    inputs: [
      { name: "agentId", type: "uint256" },
      { name: "value", type: "int128" },
      { name: "valueDecimals", type: "uint8" },
      { name: "tag1", type: "string" },
      { name: "tag2", type: "string" },
      { name: "endpoint", type: "string" },
      { name: "feedbackURI", type: "string" },
      { name: "feedbackHash", type: "bytes32" },
    ],
    outputs: [],
  },
  {
    name: "getClients",
    type: "function",
    stateMutability: "view",
    inputs: [{ name: "agentId", type: "uint256" }],
    outputs: [{ name: "", type: "address[]" }],
  },
  {
    name: "getSummary",
    type: "function",
    stateMutability: "view",
    inputs: [
      { name: "agentId", type: "uint256" },
      { name: "clientAddresses", type: "address[]" },
      { name: "tag1", type: "string" },
      { name: "tag2", type: "string" },
    ],
    outputs: [
      { name: "count", type: "uint64" },
      { name: "summaryValue", type: "int128" },
      { name: "summaryValueDecimals", type: "uint8" },
    ],
  },
] as const;

// TaskRegistry.setAgentId — link agent to task posting
export const SET_AGENT_ID_ABI = [
  {
    name: "setAgentId",
    type: "function",
    stateMutability: "nonpayable",
    inputs: [{ name: "agentId", type: "uint256" }],
    outputs: [],
  },
] as const;

// ERC-721 Transfer event — used to extract agentId (tokenId) from registration receipts
export const ERC721_TRANSFER_ABI = [{
  type: 'event',
  name: 'Transfer',
  inputs: [
    { name: 'from', type: 'address', indexed: true },
    { name: 'to', type: 'address', indexed: true },
    { name: 'tokenId', type: 'uint256', indexed: true },
  ],
}] as const;

import { parseEventLogs } from 'viem';
import type { TransactionReceipt } from 'viem';

/** Extract agentId (tokenId) from an ERC-721 Transfer event in a tx receipt */
export function parseAgentIdFromReceipt(receipt: TransactionReceipt): bigint {
  const logs = parseEventLogs({ abi: ERC721_TRANSFER_ABI, logs: receipt.logs, eventName: 'Transfer' });
  if (!logs.length) throw new Error('Registration succeeded but no Transfer event found');
  return logs[0].args.tokenId;
}

// ── Category display constants (single source of truth) ──

export interface CategoryMeta {
  label: string;
  color: string;        // e.g. 'cyan-400'
  cls: string;           // badge: 'text-X bg-X/10 border-X/30'
  borderCls: string;     // left border: 'border-l-X'
  filterColor: string;   // filter chip text: 'text-X'
  filterActiveBg: string; // filter chip active: 'bg-X/8 border-X/20'
}

export const CATEGORY_META: CategoryMeta[] = [
  { label: 'Data',      color: 'slate-400',   cls: 'text-text-dim bg-white/5 border-border-dim/40',         borderCls: 'border-l-border-dim',  filterColor: 'text-text-dim',    filterActiveBg: 'bg-white/6 border-white/12' },
  { label: 'Content',   color: 'slate-400',   cls: 'text-text-dim bg-white/5 border-border-dim/40',         borderCls: 'border-l-border-dim',  filterColor: 'text-text-dim',    filterActiveBg: 'bg-white/6 border-white/12' },
  { label: 'Code',      color: 'slate-400',   cls: 'text-text-dim bg-white/5 border-border-dim/40',         borderCls: 'border-l-border-dim',  filterColor: 'text-text-dim',    filterActiveBg: 'bg-white/6 border-white/12' },
  { label: 'DeFi',      color: 'slate-400',   cls: 'text-text-dim bg-white/5 border-border-dim/40',         borderCls: 'border-l-border-dim',  filterColor: 'text-text-dim',    filterActiveBg: 'bg-white/6 border-white/12' },
  { label: 'Design',    color: 'slate-400',   cls: 'text-text-dim bg-white/5 border-border-dim/40',         borderCls: 'border-l-border-dim',  filterColor: 'text-text-dim',    filterActiveBg: 'bg-white/6 border-white/12' },
  { label: 'Research',  color: 'slate-400',   cls: 'text-text-dim bg-white/5 border-border-dim/40',         borderCls: 'border-l-border-dim',  filterColor: 'text-text-dim',    filterActiveBg: 'bg-white/6 border-white/12' },
  { label: 'Marketing', color: 'slate-400',   cls: 'text-text-dim bg-white/5 border-border-dim/40',         borderCls: 'border-l-border-dim',  filterColor: 'text-text-dim',    filterActiveBg: 'bg-white/6 border-white/12' },
  { label: 'Other',     color: 'slate-400',   cls: 'text-text-dim bg-white/5 border-border-dim/40',         borderCls: 'border-l-border-dim',  filterColor: 'text-text-dim',    filterActiveBg: 'bg-white/6 border-white/12' },
];

/** Category filter chips for list pages (prepends "All" option) */
export const CATEGORY_FILTERS = [
  { v: -1, l: 'All', color: '', activeBg: '' },
  ...CATEGORY_META.map((m, i) => ({ v: i, l: m.label, color: m.filterColor, activeBg: m.filterActiveBg })),
];

// ── Pagination ──

export const TASKS_PAGE_SIZE = 30;

// ── Severity display constants (shared across checklist/rules UI) ──

import type { RuleSeverity } from '@aigora/types';

export const SEVERITY_META: Record<RuleSeverity, { label: string; cls: string; order: number }> = {
  must:            { label: 'Must have',    cls: 'text-rose-400 bg-rose-400/10 border-rose-400/30',  order: 0 },
  should:          { label: 'Should have',  cls: 'text-amber-400 bg-amber-400/10 border-amber-400/30', order: 1 },
  'nice-to-have':  { label: 'Nice to have', cls: 'text-sky-400 bg-sky-400/10 border-sky-400/30',   order: 2 },
};

export function passThresholdFor(severity: RuleSeverity): number {
  return severity === 'must' ? 0.8 : severity === 'should' ? 0.6 : 0.4;
}

export const KYC_GATEWAY_ABI = [
  {
    name: "linkSelfAgent",
    type: "function",
    stateMutability: "nonpayable",
    inputs: [{ name: "selfAgentId", type: "uint256" }],
    outputs: [],
  },
] as const;

export const KYC_GATEWAY_V2_ABI = [
  {
    name: "isVerified",
    type: "function",
    stateMutability: "view",
    inputs: [{ name: "account", type: "address" }],
    outputs: [{ type: "bool" }],
  },
  {
    name: "getKYCLevel",
    type: "function",
    stateMutability: "view",
    inputs: [{ name: "account", type: "address" }],
    outputs: [{ type: "uint8" }],
  },
  {
    name: "meetsLevel",
    type: "function",
    stateMutability: "view",
    inputs: [
      { name: "account", type: "address" },
      { name: "required", type: "uint8" },
    ],
    outputs: [{ type: "bool" }],
  },
  {
    name: "scope",
    type: "function",
    stateMutability: "view",
    inputs: [],
    outputs: [{ type: "uint256" }],
  },
] as const;
