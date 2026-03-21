import type { TaskCategory } from './task';

export interface AgentMetadata {
  name: string;
  description: string;
  skills: string[];
  supportedCategories: TaskCategory[];
  services: { type: string; endpoint: string }[];
  x402Support: boolean;
}

export interface AgentProfile {
  id: bigint;
  owner: `0x${string}`;
  wallet: `0x${string}`;
  metadataURI: string;
  metadata?: AgentMetadata;
  reputation: ReputationSummary;
}

export interface ReputationSummary {
  quality: number;
  timeliness: number;
  accuracy: number;
  totalTasks: number;
  averageScore: number;
}

export interface FeedbackInput {
  agentId: bigint;
  quality: number;
  timeliness: number;
  accuracy: number;
  proofIPFS: string;
}
