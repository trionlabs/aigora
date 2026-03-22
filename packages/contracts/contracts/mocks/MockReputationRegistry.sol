// SPDX-License-Identifier: MIT
pragma solidity ^0.8.27;

import "../interfaces/IERC8004Reputation.sol";

/// @title MockReputationRegistry — Test mock for ERC-8004 Reputation Registry
contract MockReputationRegistry is IERC8004Reputation {
    // Store mock reputation scores per agentId
    mapping(uint256 => int128) public mockScores;
    mapping(uint256 => address[]) private _clients;

    function setMockScore(uint256 agentId, int128 score) external {
        mockScores[agentId] = score;
        // Add caller as a mock client if not already
        bool found = false;
        for (uint i = 0; i < _clients[agentId].length; i++) {
            if (_clients[agentId][i] == msg.sender) { found = true; break; }
        }
        if (!found) _clients[agentId].push(msg.sender);
    }

    function giveFeedback(
        uint256, int128, uint8, string calldata, string calldata,
        string calldata, string calldata, bytes32
    ) external pure {
        // Mock: no-op
    }

    function revokeFeedback(uint256, uint64) external pure {
        // Mock: no-op
    }

    function appendResponse(
        uint256, address, uint64, string calldata, bytes32
    ) external pure {
        // Mock: no-op
    }

    function readFeedback(
        uint256, address, uint64
    ) external pure returns (int128, uint8, string memory, string memory, bool) {
        return (0, 0, "", "", false);
    }

    function readAllFeedback(
        uint256, address[] calldata, string calldata, string calldata, bool
    ) external pure returns (
        address[] memory, uint64[] memory, int128[] memory,
        uint8[] memory, string[] memory, string[] memory, bool[] memory
    ) {
        return (
            new address[](0), new uint64[](0), new int128[](0),
            new uint8[](0), new string[](0), new string[](0), new bool[](0)
        );
    }

    function getSummary(
        uint256 agentId,
        address[] calldata,
        string calldata,
        string calldata
    ) external view returns (uint64 count, int128 summaryValue, uint8 summaryValueDecimals) {
        if (_clients[agentId].length == 0) {
            return (0, 0, 0);
        }
        return (uint64(_clients[agentId].length), mockScores[agentId], 0);
    }

    function getClients(uint256 agentId) external view returns (address[] memory) {
        return _clients[agentId];
    }

    function getLastIndex(uint256, address) external pure returns (uint64) {
        return 0;
    }
}
