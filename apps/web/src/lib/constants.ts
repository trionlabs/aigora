import type { Hex } from "viem";
import { CONTRACTS, USDC_ADDRESS as _USDC } from "$lib/addresses";

export const TASK_REGISTRY = CONTRACTS.taskRegistry;
export const IDENTITY_REGISTRY = CONTRACTS.identityRegistry;
export const USDC_ADDRESS = _USDC;

// Fee currency adapter for USDC on Celo Sepolia (CIP-64)
export const USDC_FEE_ADAPTER_SEPOLIA = "0x4822e58de6f5e485eF90df51C41CE01721331dC0" as Hex;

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

// ERC-8004 Reputation Registry — giveFeedback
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
