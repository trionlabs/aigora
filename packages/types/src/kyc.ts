export enum KYCLevel {
  None = 0,
  Basic = 1,      // proof-of-human (unique nullifier)
  Standard = 2,   // basic + age 18+ + OFAC screening
  Enhanced = 3,   // standard + nationality disclosure
}

export interface KYCAttestation {
  verified: boolean;
  selfAgentId: number;      // Self Protocol Agent ID (ERC-721 on SelfAgentRegistry)
  verifiedAt: number;       // unix timestamp
}

export interface KYCAttestationV2 {
  verified: boolean;
  kycLevel: KYCLevel;
  nullifier: string;
  olderThan: number;
  ofacClean: boolean;
  nationality: string;
  verifiedAt: number;
}

export interface KYCVerificationSession {
  sessionToken: string;
  deepLink: string;         // for Self app QR code
  status: "pending" | "verified" | "failed" | "expired";
  createdAt: number;
  expiresAt: number;        // 30 min TTL
}
