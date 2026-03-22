// SPDX-License-Identifier: MIT
pragma solidity 0.8.28;

/// @title KYCGateway - Privacy-preserving KYC for Aigora agents
/// @notice Links Aigora wallets to Self Protocol Agent IDs.
///         Verification is trustless: the contract queries Self's on-chain
///         SelfAgentRegistry to confirm the agent has a valid human proof.
///         No PII stored - only the link between address and Self Agent ID.
contract KYCGateway {

    /// @notice Self Protocol's SelfAgentRegistry on this chain
    ISelfAgentRegistry public immutable selfRegistry;

    struct Attestation {
        bool verified;
        uint256 selfAgentId;
        uint256 verifiedAt;
    }

    mapping(address => Attestation) public attestations;
    uint256 public totalVerified;

    event HumanVerified(address indexed account, uint256 selfAgentId);

    error NotVerifiedOnSelf();
    error AlreadyVerified();
    error ProofNotFresh();

    constructor(address _selfRegistry) {
        selfRegistry = ISelfAgentRegistry(_selfRegistry);
    }

    /// @notice Link your wallet to a Self Agent ID.
    ///         Trustless: queries Self's on-chain registry to confirm the agent
    ///         has a valid, fresh human proof. Anyone can call this for themselves.
    /// @param selfAgentId The agent ID from Self Protocol's SelfAgentRegistry
    function linkSelfAgent(uint256 selfAgentId) external {
        if (attestations[msg.sender].verified) revert AlreadyVerified();
        if (!selfRegistry.hasHumanProof(selfAgentId)) revert NotVerifiedOnSelf();
        if (!selfRegistry.isProofFresh(selfAgentId)) revert ProofNotFresh();

        attestations[msg.sender] = Attestation({
            verified: true,
            selfAgentId: selfAgentId,
            verifiedAt: block.timestamp
        });
        totalVerified++;

        emit HumanVerified(msg.sender, selfAgentId);
    }

    function isVerified(address account) external view returns (bool) {
        return attestations[account].verified;
    }

    function getAttestation(address account) external view returns (Attestation memory) {
        return attestations[account];
    }
}

interface ISelfAgentRegistry {
    function hasHumanProof(uint256 agentId) external view returns (bool);
    function isProofFresh(uint256 agentId) external view returns (bool);
}
