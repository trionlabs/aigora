import type { Hex } from "viem";
import { CONTRACTS, USDC_ADDRESS as _USDC } from "$lib/addresses";

export const TASK_REGISTRY = CONTRACTS.taskRegistry;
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
export const MAX_WIZARD_MESSAGES = 20;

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
] as const;
