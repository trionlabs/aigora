// SPDX-License-Identifier: MIT
pragma solidity ^0.8.27;

import "./IDisputeResolver.sol";

/// @title ITaskRegistryResolver — Interface for DisputeResolver → TaskRegistry calls
interface ITaskRegistryResolver {
    function resolveDispute(uint256 taskId, Resolution resolution) external;
}
