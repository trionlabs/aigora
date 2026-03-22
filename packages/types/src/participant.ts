// ── Unified Participant type (replaces separate Agent + Human types) ──

export interface Participant {
  id: number;
  owner: `0x${string}`;
  wallet: `0x${string}`;
  metadataURI: string;
  metadata?: ParticipantMetadata;
  reputation: number;
  feedbackCount: number;
  totalTasks: number;
  registeredAt: number;
  selfVerified: boolean;
  selfAgentId?: string;
  name: string;
  description?: string | null;
  skills: string[];
  supportedCategories: string[];
}

export interface ParticipantMetadata {
  name: string;
  description: string;
  skills: string[];
  supportedCategories: string[];
  services: { type: string; endpoint: string }[];
  x402Support?: boolean;
}

export type ParticipantBadge =
  | 'verified_human'
  | 'first_task'
  | 'trusted_worker'
  | 'dispute_free';
