// SPDX-License-Identifier: MIT
pragma solidity ^0.8.27;

import "@openzeppelin/contracts/access/AccessControl.sol";
import "./interfaces/IDisputeResolver.sol";
import "./interfaces/ITaskRegistryResolver.sol";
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
    uint256 public disputeTimeout;

    mapping(uint256 => Dispute) public disputes;
    mapping(uint256 => uint256) public taskToDispute;

    event DisputeInitiated(uint256 indexed disputeId, uint256 indexed taskId);
    event DisputeResolved(
        uint256 indexed disputeId,
        uint256 indexed taskId,
        Resolution resolution
    );

    constructor(address _hub, address _initialValidator, uint256 _disputeTimeout) {
        hub = AigoraHub(_hub);
        _grantRole(DEFAULT_ADMIN_ROLE, msg.sender);
        require(_initialValidator != address(0), "Zero validator");
        _grantRole(VALIDATOR_ROLE, _initialValidator);
        require(_disputeTimeout >= 86400 && _disputeTimeout <= 2592000, "Dispute timeout OOB");
        disputeTimeout = _disputeTimeout;
    }

    function initiateDispute(
        uint256 taskId
    ) external override returns (uint256 disputeId) {
        address taskRegistry = hub.taskRegistry();
        require(msg.sender == taskRegistry, "Only TaskRegistry");
        require(taskToDispute[taskId] == 0, "Dispute exists");

        disputeId = ++_nextDisputeId;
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

        ITaskRegistryResolver(hub.taskRegistry()).resolveDispute(
            d.taskId,
            resolution
        );

        emit DisputeResolved(disputeId, d.taskId, resolution);
    }

    function timeoutDispute(uint256 disputeId) external {
        Dispute storage d = disputes[disputeId];
        require(d.status == DisputeStatus.Open, "Not open");
        require(block.timestamp > d.createdAt + disputeTimeout, "Timeout not reached");

        d.status = DisputeStatus.Resolved;
        d.resolution = Resolution.Split;
        d.resolvedAt = block.timestamp;

        ITaskRegistryResolver(hub.taskRegistry()).resolveDispute(d.taskId, Resolution.Split);
        emit DisputeResolved(disputeId, d.taskId, Resolution.Split);
    }

    event ConfigUpdated(string key, uint256 value);

    function setDisputeTimeout(uint256 _timeout) external onlyRole(DEFAULT_ADMIN_ROLE) {
        require(_timeout >= 86400 && _timeout <= 2592000, "Dispute timeout OOB");
        disputeTimeout = _timeout;
        emit ConfigUpdated("disputeTimeout", _timeout);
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
