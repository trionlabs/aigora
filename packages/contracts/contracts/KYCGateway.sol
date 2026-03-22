// SPDX-License-Identifier: MIT
pragma solidity 0.8.28;

/// @title KYCGateway - Privacy-preserving KYC for Aigora agents
/// @notice Links Aigora wallets to Self Protocol Agent IDs.
///         Verification is trustless: the contract checks that msg.sender
///         owns the Self Agent ID (ERC-721 ownerOf) AND that the agent
///         has a valid human proof on Self's registry.
contract KYCGateway {

    ISelfAgentRegistry public immutable selfRegistry;

    struct Attestation {
        bool verified;
        uint256 selfAgentId;
        uint256 verifiedAt;
    }

    mapping(address => Attestation) public attestations;
    uint256 public totalVerified;

    event HumanVerified(address indexed account, uint256 selfAgentId);

    error NotOwnerOfAgent();
    error NotVerifiedOnSelf();
    error AlreadyVerified();
    error ProofNotFresh();

    constructor(address _selfRegistry) {
        selfRegistry = ISelfAgentRegistry(_selfRegistry);
    }

    /// @notice Link your wallet to a Self Agent ID.
    ///         Three trustless checks:
    ///         1. msg.sender must own the Self Agent NFT (ERC-721 ownerOf)
    ///         2. Agent must have a valid human proof (passport ZK verified)
    ///         3. Proof must be fresh (not expired)
    function linkSelfAgent(uint256 selfAgentId) external {
        if (attestations[msg.sender].verified) revert AlreadyVerified();
        if (selfRegistry.ownerOf(selfAgentId) != msg.sender) revert NotOwnerOfAgent();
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
    function ownerOf(uint256 tokenId) external view returns (address);
    function hasHumanProof(uint256 agentId) external view returns (bool);
    function isProofFresh(uint256 agentId) external view returns (bool);
}
