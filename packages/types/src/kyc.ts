export enum KYCLevel {
  None = 0,
  Basic = 1,      // proof-of-human (unique nullifier)
  Standard = 2,   // basic + age 18+ + OFAC screening
  Enhanced = 3,   // standard + nationality disclosure
}

export interface KYCAttestation {
  level: KYCLevel;
  verified: boolean;
  verifiedAt: number;       // unix timestamp
  nullifier: string;        // sybil resistance
  olderThan: number;        // verified minimum age (0 if not checked)
  ofacCleared: boolean;
  agentCount: number;       // how many agents this human controls
}

export interface KYCVerificationSession {
  sessionToken: string;
  deepLink: string;         // for Self app QR code
  status: "pending" | "verified" | "failed" | "expired";
  createdAt: number;
  expiresAt: number;        // 30 min TTL
}

export interface SelfAgentInfo {
  agentId: bigint;
  verified: boolean;
  hasHumanProof: boolean;
  proofFresh: boolean;
  agentKey: string;
}
