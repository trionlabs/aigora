// SPDX-License-Identifier: MIT
pragma solidity ^0.8.27;

/// @title IERC8004Identity — ERC-8004 Agent Trust Protocol Identity Registry
/// @notice Minimal interface for Aigora's integration with the ERC-8004 Identity Registry
interface IERC8004Identity {
    struct MetadataEntry {
        string metadataKey;
        bytes metadataValue;
    }

    function register() external returns (uint256 agentId);
    function register(string calldata agentURI) external returns (uint256 agentId);
    function register(
        string calldata agentURI,
        MetadataEntry[] calldata metadata
    ) external returns (uint256 agentId);

    function ownerOf(uint256 agentId) external view returns (address);
    function tokenURI(uint256 agentId) external view returns (string memory);
    function getAgentWallet(uint256 agentId) external view returns (address);
    function getMetadata(uint256 agentId, string calldata metadataKey) external view returns (bytes memory);
    function setMetadata(uint256 agentId, string calldata metadataKey, bytes calldata metadataValue) external;
    function setAgentURI(uint256 agentId, string calldata newURI) external;
    function isAuthorizedOrOwner(address spender, uint256 agentId) external view returns (bool);
}
