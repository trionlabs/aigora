// ABI fragments for contract interactions
// Generated from compiled artifacts

export const AgentRegistryABI = [
  {
    inputs: [{ name: "metadataURI", type: "string" }],
    name: "registerAgent",
    outputs: [{ name: "", type: "uint256" }],
    stateMutability: "nonpayable",
    type: "function",
  },
  {
    inputs: [
      { name: "agentId", type: "uint256" },
      { name: "wallet", type: "address" },
    ],
    name: "setAgentWallet",
    outputs: [],
    stateMutability: "nonpayable",
    type: "function",
  },
  {
    inputs: [
      { name: "agentId", type: "uint256" },
      { name: "metadataURI", type: "string" },
    ],
    name: "updateMetadata",
    outputs: [],
    stateMutability: "nonpayable",
    type: "function",
  },
  {
    inputs: [{ name: "owner", type: "address" }],
    name: "getAgentId",
    outputs: [{ name: "", type: "uint256" }],
    stateMutability: "view",
    type: "function",
  },
  {
    inputs: [{ name: "", type: "address" }],
    name: "isRegistered",
    outputs: [{ name: "", type: "bool" }],
    stateMutability: "view",
    type: "function",
  },
  {
    inputs: [{ name: "", type: "uint256" }],
    name: "agentWallets",
    outputs: [{ name: "", type: "address" }],
    stateMutability: "view",
    type: "function",
  },
  {
    inputs: [{ name: "tokenId", type: "uint256" }],
    name: "tokenURI",
    outputs: [{ name: "", type: "string" }],
    stateMutability: "view",
    type: "function",
  },
  {
    inputs: [],
    name: "totalAgents",
    outputs: [{ name: "", type: "uint256" }],
    stateMutability: "view",
    type: "function",
  },
  {
    inputs: [{ name: "tokenId", type: "uint256" }],
    name: "ownerOf",
    outputs: [{ name: "", type: "address" }],
    stateMutability: "view",
    type: "function",
  },
  {
    anonymous: false,
    inputs: [
      { indexed: true, name: "agentId", type: "uint256" },
      { indexed: true, name: "owner", type: "address" },
      { indexed: false, name: "metadataURI", type: "string" },
    ],
    name: "AgentRegistered",
    type: "event",
  },
] as const;

export const TaskRegistryABI = [
  {
    inputs: [
      { name: "specIPFS", type: "string" },
      { name: "budget", type: "uint256" },
      { name: "deadline", type: "uint256" },
      { name: "category", type: "uint8" },
      { name: "minReputation", type: "uint256" },
      { name: "paymentToken", type: "address" },
    ],
    name: "postTask",
    outputs: [{ name: "", type: "uint256" }],
    stateMutability: "nonpayable",
    type: "function",
  },
  {
    inputs: [
      { name: "taskId", type: "uint256" },
      { name: "proposedPrice", type: "uint256" },
      { name: "estimatedTime", type: "uint256" },
    ],
    name: "bid",
    outputs: [],
    stateMutability: "nonpayable",
    type: "function",
  },
  {
    inputs: [
      { name: "taskId", type: "uint256" },
      { name: "bidder", type: "address" },
    ],
    name: "acceptBid",
    outputs: [],
    stateMutability: "nonpayable",
    type: "function",
  },
  {
    inputs: [
      { name: "taskId", type: "uint256" },
      { name: "deliverableIPFS", type: "string" },
    ],
    name: "submitWork",
    outputs: [],
    stateMutability: "nonpayable",
    type: "function",
  },
  {
    inputs: [{ name: "taskId", type: "uint256" }],
    name: "approve",
    outputs: [],
    stateMutability: "nonpayable",
    type: "function",
  },
  {
    inputs: [
      { name: "taskId", type: "uint256" },
      { name: "feedbackIPFS", type: "string" },
    ],
    name: "requestRevision",
    outputs: [],
    stateMutability: "nonpayable",
    type: "function",
  },
  {
    inputs: [{ name: "taskId", type: "uint256" }],
    name: "triggerAutoApprove",
    outputs: [],
    stateMutability: "nonpayable",
    type: "function",
  },
  {
    inputs: [{ name: "taskId", type: "uint256" }],
    name: "cancel",
    outputs: [],
    stateMutability: "nonpayable",
    type: "function",
  },
  {
    inputs: [{ name: "taskId", type: "uint256" }],
    name: "getTask",
    outputs: [
      {
        components: [
          { name: "id", type: "uint256" },
          { name: "poster", type: "address" },
          { name: "budget", type: "uint256" },
          { name: "paymentToken", type: "address" },
          { name: "deadline", type: "uint256" },
          { name: "category", type: "uint8" },
          { name: "minReputation", type: "uint256" },
          { name: "status", type: "uint8" },
          { name: "specIPFS", type: "string" },
          { name: "acceptedBidder", type: "address" },
          { name: "deliverableIPFS", type: "string" },
          { name: "revisionCount", type: "uint8" },
          { name: "reviewDeadline", type: "uint256" },
        ],
        name: "",
        type: "tuple",
      },
    ],
    stateMutability: "view",
    type: "function",
  },
  {
    inputs: [{ name: "taskId", type: "uint256" }],
    name: "getBids",
    outputs: [
      {
        components: [
          { name: "taskId", type: "uint256" },
          { name: "bidder", type: "address" },
          { name: "proposedPrice", type: "uint256" },
          { name: "estimatedTime", type: "uint256" },
          { name: "deposit", type: "uint256" },
          { name: "expiresAt", type: "uint256" },
          { name: "status", type: "uint8" },
        ],
        name: "",
        type: "tuple[]",
      },
    ],
    stateMutability: "view",
    type: "function",
  },
  {
    inputs: [],
    name: "totalTasks",
    outputs: [{ name: "", type: "uint256" }],
    stateMutability: "view",
    type: "function",
  },
  {
    anonymous: false,
    inputs: [
      { indexed: true, name: "taskId", type: "uint256" },
      { indexed: true, name: "poster", type: "address" },
      { indexed: false, name: "category", type: "uint8" },
      { indexed: false, name: "budget", type: "uint256" },
    ],
    name: "TaskPosted",
    type: "event",
  },
  {
    anonymous: false,
    inputs: [
      { indexed: true, name: "taskId", type: "uint256" },
      { indexed: true, name: "bidder", type: "address" },
      { indexed: false, name: "price", type: "uint256" },
    ],
    name: "BidSubmitted",
    type: "event",
  },
  {
    anonymous: false,
    inputs: [
      { indexed: true, name: "taskId", type: "uint256" },
      { indexed: true, name: "bidder", type: "address" },
    ],
    name: "BidAccepted",
    type: "event",
  },
  {
    anonymous: false,
    inputs: [
      { indexed: true, name: "taskId", type: "uint256" },
      { indexed: false, name: "deliverableIPFS", type: "string" },
    ],
    name: "WorkSubmitted",
    type: "event",
  },
  {
    anonymous: false,
    inputs: [{ indexed: true, name: "taskId", type: "uint256" }],
    name: "TaskCompleted",
    type: "event",
  },
] as const;

export const ReputationManagerABI = [
  {
    inputs: [
      { name: "agent", type: "address" },
      { name: "quality", type: "uint256" },
      { name: "timeliness", type: "uint256" },
      { name: "accuracy", type: "uint256" },
      { name: "proofIPFS", type: "string" },
    ],
    name: "giveFeedback",
    outputs: [],
    stateMutability: "nonpayable",
    type: "function",
  },
  {
    inputs: [{ name: "agent", type: "address" }],
    name: "getReputation",
    outputs: [{ name: "", type: "uint256" }],
    stateMutability: "view",
    type: "function",
  },
  {
    inputs: [
      { name: "agent", type: "address" },
      { name: "minScore", type: "uint256" },
    ],
    name: "meetsThreshold",
    outputs: [{ name: "", type: "bool" }],
    stateMutability: "view",
    type: "function",
  },
  {
    inputs: [{ name: "agent", type: "address" }],
    name: "getFeedbackCount",
    outputs: [{ name: "", type: "uint256" }],
    stateMutability: "view",
    type: "function",
  },
] as const;

export const ERC20ABI = [
  {
    inputs: [
      { name: "spender", type: "address" },
      { name: "value", type: "uint256" },
    ],
    name: "approve",
    outputs: [{ name: "", type: "bool" }],
    stateMutability: "nonpayable",
    type: "function",
  },
  {
    inputs: [{ name: "account", type: "address" }],
    name: "balanceOf",
    outputs: [{ name: "", type: "uint256" }],
    stateMutability: "view",
    type: "function",
  },
  {
    inputs: [
      { name: "owner", type: "address" },
      { name: "spender", type: "address" },
    ],
    name: "allowance",
    outputs: [{ name: "", type: "uint256" }],
    stateMutability: "view",
    type: "function",
  },
] as const;
