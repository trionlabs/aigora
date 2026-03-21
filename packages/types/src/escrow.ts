export enum EscrowStatus {
  Locked = 0,
  Released = 1,
  Refunded = 2,
  Disputed = 3,
}

export interface EscrowRecord {
  taskId: bigint;
  depositor: `0x${string}`;
  token: `0x${string}`;
  amount: bigint;
  platformFee: bigint;
  status: EscrowStatus;
}
