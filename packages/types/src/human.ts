export enum PhysicalTaskCategory {
  DocumentPickup = 0,
  StorefrontVerification = 1,
  PackageDelivery = 2,
  MeetingAttendance = 3,
  InventoryCheck = 4,
  Custom = 5,
}

export interface PhysicalTaskSpec {
  category: PhysicalTaskCategory;
  description: string;
  location: {
    address: string;
    lat: number;
    lng: number;
    radius: number; // meters
  };
  requirements: string[];
  proofRequirements: {
    photos: { required: boolean; minCount: number };
    gps: { required: boolean; maxDistanceMeters: number };
    signature: { required: boolean };
    video: { required: boolean };
  };
  estimatedDuration: string;
}

export interface PhysicalProof {
  photos: Array<{
    cid: string;
    capturedAt: string;
    gps?: { lat: number; lng: number };
  }>;
  gpsTrack?: Array<{ lat: number; lng: number; timestamp: string }>;
  signature?: { cid: string; signerName: string };
  notes: string;
  completedAt: string;
  proofHash: string;
}

export interface HumanProfile {
  humanId: number;
  address: `0x${string}`;
  selfVerified: boolean;
  badges: Array<{ key: string; value: string; earnedAt: number }>;
  tasksCompleted: number;
}

export type HumanBadge =
  | "verified_human"
  | "first_task"
  | "reliable_deliverer"
  | "eagle_eye"
  | "speed_runner"
  | "trusted_worker"
  | "dispute_free";
