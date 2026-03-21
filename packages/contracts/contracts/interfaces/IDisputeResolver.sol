// SPDX-License-Identifier: MIT
pragma solidity ^0.8.27;

enum Resolution {
    None,
    FavorPoster,
    FavorWorker,
    Split
}

enum DisputeStatus {
    None,
    Open,
    Resolved
}

interface IDisputeResolver {
    function initiateDispute(uint256 taskId) external returns (uint256 disputeId);
    function resolveDispute(uint256 disputeId, Resolution resolution) external;
    function getDisputeStatus(uint256 disputeId) external view returns (DisputeStatus);
}
