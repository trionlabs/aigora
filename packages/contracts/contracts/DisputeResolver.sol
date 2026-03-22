// SPDX-License-Identifier: MIT
pragma solidity ^0.8.27;

import "@openzeppelin/contracts/access/AccessControl.sol";
import "./interfaces/IDisputeResolver.sol";
import "./AigoraHub.sol";

contract DisputeResolver is IDisputeResolver, AccessControl {
    bytes32 public constant VALIDATOR_ROLE = keccak256("VALIDATOR_ROLE");

    struct Dispute {
        uint256 taskId;
        DisputeStatus status;
        Resolution resolution;
        uint256 createdAt;
        uint256 resolvedAt;
    }

    AigoraHub public hub;
    uint256 private _nextDisputeId;

    mapping(uint256 => Dispute) public disputes; // disputeId → Dispute
    mapping(uint256 => uint256) public taskToDispute; // taskId → disputeId

    event DisputeInitiated(uint256 indexed disputeId, uint256 indexed taskId);
    event DisputeResolved(
        uint256 indexed disputeId,
        uint256 indexed taskId,
        Resolution resolution
    );

    constructor(address _hub) {
        hub = AigoraHub(_hub);
        _grantRole(DEFAULT_ADMIN_ROLE, msg.sender);
    }

    function initiateDispute(
        uint256 taskId
    ) external override returns (uint256 disputeId) {
        address taskRegistry = hub.taskRegistry();
        require(msg.sender == taskRegistry, "Only TaskRegistry");
        require(taskToDispute[taskId] == 0, "Dispute exists");

        disputeId = ++_nextDisputeId; // 1-indexed to distinguish from 0 default
        disputes[disputeId] = Dispute({
            taskId: taskId,
            status: DisputeStatus.Open,
            resolution: Resolution.None,
            createdAt: block.timestamp,
            resolvedAt: 0
        });
        taskToDispute[taskId] = disputeId;

        emit DisputeInitiated(disputeId, taskId);
    }

    function resolveDispute(
        uint256 disputeId,
        Resolution resolution
    ) external override onlyRole(VALIDATOR_ROLE) {
        Dispute storage d = disputes[disputeId];
        require(d.status == DisputeStatus.Open, "Not open");
        require(resolution != Resolution.None, "Invalid resolution");

        d.status = DisputeStatus.Resolved;
        d.resolution = resolution;
        d.resolvedAt = block.timestamp;

        // Call TaskRegistry to execute the resolution
        address taskRegistry = hub.taskRegistry();
        (bool success, ) = taskRegistry.call(
            abi.encodeWithSignature(
                "resolveDispute(uint256,uint8)",
                d.taskId,
                uint8(resolution)
            )
        );
        require(success, "Resolution execution failed");

        emit DisputeResolved(disputeId, d.taskId, resolution);
    }

    function getDisputeStatus(
        uint256 disputeId
    ) external view override returns (DisputeStatus) {
        return disputes[disputeId].status;
    }

    function getDispute(
        uint256 disputeId
    ) external view returns (Dispute memory) {
        return disputes[disputeId];
    }

    function getDisputeByTask(
        uint256 taskId
    ) external view returns (Dispute memory) {
        uint256 disputeId = taskToDispute[taskId];
        require(disputeId != 0, "No dispute for task");
        return disputes[disputeId];
    }

    function totalDisputes() external view returns (uint256) {
        return _nextDisputeId;
    }
}
