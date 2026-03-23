// ── ABI definitions ──────────────────────────────────────────────────
// Event signatures MUST match the deployed contracts exactly.
//
// Sources:
// - AgentRegistry (IdentityRegistryUpgradeable): Blockscout verified at 0x7274e874
// - TaskRegistry: packages/contracts/artifacts/contracts/TaskRegistry.sol
// - EscrowVault: packages/contracts/artifacts/contracts/EscrowVault.sol
// - DisputeResolver: packages/contracts/artifacts/contracts/DisputeResolver.sol
// - ReputationManager (ReputationRegistryUpgradeable): Blockscout verified at 0x16e0FA7f

// ── IdentityRegistryUpgradeable (ERC-8004) ──────────────────────────
export const agentRegistryAbi = [
  {
    anonymous: false,
    inputs: [
      { indexed: true, name: 'agentId', type: 'uint256' },
      { indexed: false, name: 'agentURI', type: 'string' },
      { indexed: true, name: 'owner', type: 'address' },
    ],
    name: 'Registered',
    type: 'event',
  },
  {
    anonymous: false,
    inputs: [
      { indexed: true, name: 'agentId', type: 'uint256' },
      { indexed: false, name: 'newURI', type: 'string' },
      { indexed: true, name: 'updatedBy', type: 'address' },
    ],
    name: 'URIUpdated',
    type: 'event',
  },
  {
    anonymous: false,
    inputs: [
      { indexed: true, name: 'agentId', type: 'uint256' },
      { indexed: true, name: 'indexedMetadataKey', type: 'string' },
      { indexed: false, name: 'metadataKey', type: 'string' },
      { indexed: false, name: 'metadataValue', type: 'bytes' },
    ],
    name: 'MetadataSet',
    type: 'event',
  },
] as const;

// ── IdentityRegistryUpgradeable read functions (for scanner) ─────────
export const agentRegistryReadAbi = [
  { name: 'ownerOf', type: 'function', stateMutability: 'view',
    inputs: [{ name: 'tokenId', type: 'uint256' }],
    outputs: [{ type: 'address' }] },
  { name: 'tokenURI', type: 'function', stateMutability: 'view',
    inputs: [{ name: 'tokenId', type: 'uint256' }],
    outputs: [{ type: 'string' }] },
  { name: 'getAgentWallet', type: 'function', stateMutability: 'view',
    inputs: [{ name: 'agentId', type: 'uint256' }],
    outputs: [{ type: 'address' }] },
] as const;

// ── TaskRegistry ─────────────────────────────────────────────────────
export const taskRegistryAbi = [
  {
    anonymous: false,
    inputs: [
      { indexed: true, name: 'taskId', type: 'uint256' },
      { indexed: true, name: 'poster', type: 'address' },
      { indexed: false, name: 'category', type: 'uint8' },
      { indexed: false, name: 'budget', type: 'uint256' },
      { indexed: false, name: 'deadline', type: 'uint256' },
      { indexed: false, name: 'paymentToken', type: 'address' },
      { indexed: false, name: 'specIPFS', type: 'string' },
      { indexed: false, name: 'minReputation', type: 'uint256' },
    ],
    name: 'TaskPosted',
    type: 'event',
  },
  {
    anonymous: false,
    inputs: [
      { indexed: true, name: 'taskId', type: 'uint256' },
      { indexed: true, name: 'bidder', type: 'address' },
      { indexed: false, name: 'price', type: 'uint256' },
      { indexed: false, name: 'proposalIPFS', type: 'string' },
    ],
    name: 'BidSubmitted',
    type: 'event',
  },
  {
    anonymous: false,
    inputs: [
      { indexed: true, name: 'taskId', type: 'uint256' },
      { indexed: true, name: 'bidder', type: 'address' },
      { indexed: false, name: 'submissionDeadline', type: 'uint256' },
    ],
    name: 'BidAccepted',
    type: 'event',
  },
  {
    anonymous: false,
    inputs: [{ indexed: true, name: 'taskId', type: 'uint256' }],
    name: 'TaskSubmissionExpired',
    type: 'event',
  },
  {
    anonymous: false,
    inputs: [
      { indexed: true, name: 'taskId', type: 'uint256' },
      { indexed: false, name: 'deliverableIPFS', type: 'string' },
    ],
    name: 'WorkSubmitted',
    type: 'event',
  },
  {
    anonymous: false,
    inputs: [{ indexed: true, name: 'taskId', type: 'uint256' }],
    name: 'TaskCompleted',
    type: 'event',
  },
  {
    anonymous: false,
    inputs: [
      { indexed: true, name: 'taskId', type: 'uint256' },
      { indexed: false, name: 'revisionCount', type: 'uint8' },
      { indexed: false, name: 'feedbackIPFS', type: 'string' },
    ],
    name: 'RevisionRequested',
    type: 'event',
  },
  {
    anonymous: false,
    inputs: [{ indexed: true, name: 'taskId', type: 'uint256' }],
    name: 'TaskCancelled',
    type: 'event',
  },
  {
    anonymous: false,
    inputs: [{ indexed: true, name: 'taskId', type: 'uint256' }],
    name: 'TaskExpired',
    type: 'event',
  },
  {
    anonymous: false,
    inputs: [
      { indexed: true, name: 'taskId', type: 'uint256' },
      { indexed: true, name: 'disputedBy', type: 'address' },
    ],
    name: 'TaskDisputed',
    type: 'event',
  },
  {
    anonymous: false,
    inputs: [
      { indexed: true, name: 'taskId', type: 'uint256' },
      { indexed: false, name: 'resolution', type: 'uint8' },
    ],
    name: 'DisputeResolved',
    type: 'event',
  },
  {
    anonymous: false,
    inputs: [
      { indexed: true, name: 'taskId', type: 'uint256' },
      { indexed: true, name: 'bidder', type: 'address' },
    ],
    name: 'BidWithdrawn',
    type: 'event',
  },
] as const;

// ── EscrowVault ──────────────────────────────────────────────────────
export const escrowVaultAbi = [
  {
    anonymous: false,
    inputs: [
      { indexed: true, name: 'taskId', type: 'uint256' },
      { indexed: true, name: 'depositor', type: 'address' },
      { indexed: false, name: 'token', type: 'address' },
      { indexed: false, name: 'amount', type: 'uint256' },
      { indexed: false, name: 'fee', type: 'uint256' },
    ],
    name: 'Deposited',
    type: 'event',
  },
  {
    anonymous: false,
    inputs: [
      { indexed: true, name: 'taskId', type: 'uint256' },
      { indexed: true, name: 'beneficiary', type: 'address' },
      { indexed: false, name: 'amount', type: 'uint256' },
    ],
    name: 'Released',
    type: 'event',
  },
  {
    anonymous: false,
    inputs: [
      { indexed: true, name: 'taskId', type: 'uint256' },
      { indexed: true, name: 'depositor', type: 'address' },
      { indexed: false, name: 'amount', type: 'uint256' },
    ],
    name: 'Refunded',
    type: 'event',
  },
  {
    anonymous: false,
    inputs: [{ indexed: true, name: 'taskId', type: 'uint256' }],
    name: 'Disputed',
    type: 'event',
  },
  {
    anonymous: false,
    inputs: [
      { indexed: true, name: 'taskId', type: 'uint256' },
      { indexed: false, name: 'resolution', type: 'uint8' },
      { indexed: false, name: 'workerAmount', type: 'uint256' },
      { indexed: false, name: 'posterAmount', type: 'uint256' },
    ],
    name: 'DisputeSettled',
    type: 'event',
  },
] as const;

// ── DisputeResolver ──────────────────────────────────────────────────
export const disputeResolverAbi = [
  {
    anonymous: false,
    inputs: [
      { indexed: true, name: 'disputeId', type: 'uint256' },
      { indexed: true, name: 'taskId', type: 'uint256' },
    ],
    name: 'DisputeInitiated',
    type: 'event',
  },
  {
    anonymous: false,
    inputs: [
      { indexed: true, name: 'disputeId', type: 'uint256' },
      { indexed: true, name: 'taskId', type: 'uint256' },
      { indexed: false, name: 'resolution', type: 'uint8' },
    ],
    name: 'DisputeResolved',
    type: 'event',
  },
] as const;

// ── ReputationRegistryUpgradeable (ERC-8004) ────────────────────────
export const reputationManagerAbi = [
  {
    anonymous: false,
    inputs: [
      { indexed: true, name: 'agentId', type: 'uint256' },
      { indexed: true, name: 'clientAddress', type: 'address' },
      { indexed: false, name: 'feedbackIndex', type: 'uint64' },
      { indexed: false, name: 'value', type: 'int128' },
      { indexed: false, name: 'valueDecimals', type: 'uint8' },
      { indexed: true, name: 'indexedTag1', type: 'string' },
      { indexed: false, name: 'tag1', type: 'string' },
      { indexed: false, name: 'tag2', type: 'string' },
      { indexed: false, name: 'endpoint', type: 'string' },
      { indexed: false, name: 'feedbackURI', type: 'string' },
      { indexed: false, name: 'feedbackHash', type: 'bytes32' },
    ],
    name: 'NewFeedback',
    type: 'event',
  },
] as const;

// ── KYCGateway (V1) ─────────────────────────────────────────────────
export const kycGatewayAbi = [
  {
    anonymous: false,
    inputs: [
      { indexed: true, name: 'account', type: 'address' },
      { indexed: false, name: 'selfAgentId', type: 'uint256' },
    ],
    name: 'HumanVerified',
    type: 'event',
  },
] as const;

// ── KYCGatewayV2 (Self IdentityVerificationHub V2) ─────────────────
export const kycGatewayV2Abi = [
  {
    anonymous: false,
    inputs: [
      { indexed: true, name: 'account', type: 'address' },
      { indexed: false, name: 'kycLevel', type: 'uint8' },
      { indexed: false, name: 'nullifier', type: 'uint256' },
      { indexed: false, name: 'olderThan', type: 'uint256' },
      { indexed: false, name: 'ofacClean', type: 'bool' },
    ],
    name: 'HumanVerifiedV2',
    type: 'event',
  },
] as const;
