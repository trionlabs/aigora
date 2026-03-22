// SPDX-License-Identifier: MIT
pragma solidity ^0.8.27;

import "../interfaces/IERC8004Identity.sol";

/// @title MockIdentityRegistry — Test mock for ERC-8004 Identity Registry
contract MockIdentityRegistry is IERC8004Identity {
    mapping(uint256 => address) private _owners;
    mapping(uint256 => string) private _uris;
    mapping(uint256 => address) private _wallets;
    mapping(uint256 => mapping(string => bytes)) private _metadata;

    function mockRegister(uint256 agentId) external {
        _owners[agentId] = msg.sender;
        _wallets[agentId] = msg.sender;
    }

    function register() external pure returns (uint256) {
        revert("Use mockRegister");
    }

    function register(string calldata) external pure returns (uint256) {
        revert("Use mockRegister");
    }

    function register(
        string calldata,
        MetadataEntry[] calldata
    ) external pure returns (uint256) {
        revert("Use mockRegister");
    }

    function ownerOf(uint256 agentId) external view returns (address) {
        return _owners[agentId];
    }

    function tokenURI(uint256 agentId) external view returns (string memory) {
        return _uris[agentId];
    }

    function getAgentWallet(uint256 agentId) external view returns (address) {
        return _wallets[agentId];
    }

    function getMetadata(uint256 agentId, string calldata metadataKey) external view returns (bytes memory) {
        return _metadata[agentId][metadataKey];
    }

    function setMetadata(uint256 agentId, string calldata metadataKey, bytes calldata metadataValue) external {
        require(_owners[agentId] == msg.sender, "Not owner");
        _metadata[agentId][metadataKey] = metadataValue;
    }

    function setAgentURI(uint256 agentId, string calldata newURI) external {
        require(_owners[agentId] == msg.sender, "Not owner");
        _uris[agentId] = newURI;
    }

    function isAuthorizedOrOwner(address spender, uint256 agentId) external view returns (bool) {
        return _owners[agentId] == spender || _wallets[agentId] == spender;
    }
}
