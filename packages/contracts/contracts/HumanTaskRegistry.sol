// SPDX-License-Identifier: MIT
pragma solidity ^0.8.27;

import "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";
import "./interfaces/IERC8004Identity.sol";
import "./interfaces/IDisputeResolver.sol";
import "./EscrowVault.sol";
import "./HumanRegistry.sol";
import "./AigoraHub.sol";

/// @title HumanTaskRegistry - Physical task marketplace for agents hiring humans
/// @notice Agents (ERC-8004) or verified humans can post tasks.
///         Only verified humans (HumanRegistry) can bid and complete work.
///         Shares EscrowVault with TaskRegistry via namespaced keys.
contract HumanTaskRegistry {
    using SafeERC20 for IERC20;

    enum PhysicalTaskCategory {
        DocumentPickup,
        StorefrontVerification,
        PackageDelivery,
        MeetingAttendance,
        InventoryCheck,
        Custom
    }

    enum TaskStatus {
        Open,
        InProgress,
        UnderReview,
        Revision,
        Completed,
        AutoApproved,
        Cancelled,
        Expired,
        Disputed
    }

    enum BidStatus { Pending, Accepted, Rejected, Withdrawn }

    struct PhysicalTask {
        uint256 id;
        address poster;
        bool posterIsAgent;
        uint256 budget;
        address paymentToken;
        uint256 deadline;
        PhysicalTaskCategory category;
        TaskStatus status;
        string specIPFS;
        bytes32 locationHash;
        address acceptedWorker;
        string proofIPFS;
        bytes32 proofHash;
        uint8 revisionCount;
        uint256 reviewDeadline;
        uint256 minHumanReputation;
    }

    struct HumanBid {
        uint256 taskId;
        address bidder;
        uint256 proposedPrice;
        uint256 estimatedTime;
        BidStatus status;
        string proposalIPFS;
    }

    AigoraHub public hub;
    IERC8004Identity public identityRegistry;
    HumanRegistry public humanRegistry;
    EscrowVault public escrowVault;

    uint256 private _nextTaskId;
    mapping(uint256 => PhysicalTask) public tasks;
    mapping(uint256 => HumanBid[]) private _taskBids;
    mapping(uint256 => mapping(address => bool)) public hasBid;

    // Agent address -> agentId mapping (same pattern as TaskRegistry)
    mapping(address => uint256) public addressToAgentId;

    event PhysicalTaskPosted(uint256 indexed taskId, address indexed poster, PhysicalTaskCategory category, uint256 budget);
    event HumanBidSubmitted(uint256 indexed taskId, address indexed bidder, uint256 price);
    event HumanBidAccepted(uint256 indexed taskId, address indexed worker);
    event HumanBidWithdrawn(uint256 indexed taskId, address indexed bidder);
    event ProofSubmitted(uint256 indexed taskId, string proofIPFS, bytes32 proofHash);
    event PhysicalTaskCompleted(uint256 indexed taskId);
    event PhysicalRevisionRequested(uint256 indexed taskId, uint8 revisionCount);
    event PhysicalTaskCancelled(uint256 indexed taskId);
    event PhysicalTaskExpired(uint256 indexed taskId);
    event PhysicalTaskDisputed(uint256 indexed taskId);

    constructor(
        address _hub,
        address _identityRegistry,
        address _humanRegistry,
        address _escrowVault
    ) {
        hub = AigoraHub(_hub);
        identityRegistry = IERC8004Identity(_identityRegistry);
        humanRegistry = HumanRegistry(_humanRegistry);
        escrowVault = EscrowVault(_escrowVault);
    }

    // ── Identity ─────────────────────────────────────────────────────

    function setAgentId(uint256 agentId) external {
        require(
            identityRegistry.isAuthorizedOrOwner(msg.sender, agentId),
            "Not agent owner"
        );
        addressToAgentId[msg.sender] = agentId;
    }

    function _isPoster(address addr) internal view returns (bool isAgent) {
        // Agent poster: has ERC-8004 identity
        if (addressToAgentId[addr] != 0) return true;
        // Human poster: registered in HumanRegistry
        require(humanRegistry.humanIds(addr) != 0, "Not registered as agent or human");
        return false;
    }

    function _isVerifiedHuman(address addr) internal view returns (bool) {
        return humanRegistry.humanIds(addr) != 0;
    }

    // ── Poster Functions ─────────────────────────────────────────────

    function postTask(
        string calldata specIPFS,
        uint256 budget,
        uint256 deadline,
        PhysicalTaskCategory category,
        uint256 minReputation,
        address paymentToken,
        bytes32 locationHash
    ) external returns (uint256) {
        bool isAgent = _isPoster(msg.sender);
        require(deadline > block.timestamp, "Invalid deadline");
        require(budget > 0, "Budget must be positive");

        uint256 taskId = _nextTaskId++;
        tasks[taskId] = PhysicalTask({
            id: taskId,
            poster: msg.sender,
            posterIsAgent: isAgent,
            budget: budget,
            paymentToken: paymentToken,
            deadline: deadline,
            category: category,
            status: TaskStatus.Open,
            specIPFS: specIPFS,
            locationHash: locationHash,
            acceptedWorker: address(0),
            proofIPFS: "",
            proofHash: bytes32(0),
            revisionCount: 0,
            reviewDeadline: 0,
            minHumanReputation: minReputation
        });

        // Lock budget in escrow
        IERC20(paymentToken).safeTransferFrom(msg.sender, address(this), budget);
        IERC20(paymentToken).forceApprove(address(escrowVault), budget);
        escrowVault.deposit(taskId, address(this), paymentToken, budget);

        emit PhysicalTaskPosted(taskId, msg.sender, category, budget);
        return taskId;
    }

    function acceptBid(uint256 taskId, address workerAddress) external {
        PhysicalTask storage t = tasks[taskId];
        require(t.poster == msg.sender, "Not poster");
        require(t.status == TaskStatus.Open, "Not open");
        require(hasBid[taskId][workerAddress], "No bid from worker");

        t.status = TaskStatus.InProgress;
        t.acceptedWorker = workerAddress;
        escrowVault.setBeneficiary(taskId, workerAddress);

        HumanBid[] storage bids = _taskBids[taskId];
        for (uint256 i = 0; i < bids.length; i++) {
            if (bids[i].bidder == workerAddress) {
                bids[i].status = BidStatus.Accepted;
            } else if (bids[i].status == BidStatus.Pending) {
                bids[i].status = BidStatus.Rejected;
            }
        }

        emit HumanBidAccepted(taskId, workerAddress);
    }

    function approve(uint256 taskId) external {
        PhysicalTask storage t = tasks[taskId];
        require(t.poster == msg.sender, "Not poster");
        require(t.status == TaskStatus.UnderReview, "Not under review");

        t.status = TaskStatus.Completed;
        escrowVault.release(taskId);

        // Record task completion for badge milestones
        uint256 humanId = humanRegistry.humanIds(t.acceptedWorker);
        bool completedEarly = block.timestamp < (t.deadline * 75) / 100;
        humanRegistry.recordTaskCompletion(humanId, uint8(t.category), completedEarly);

        emit PhysicalTaskCompleted(taskId);
    }

    function requestRevision(uint256 taskId, string calldata feedbackIPFS) external {
        PhysicalTask storage t = tasks[taskId];
        require(t.poster == msg.sender, "Not poster");
        require(t.status == TaskStatus.UnderReview, "Not under review");
        require(t.revisionCount < hub.maxRevisions(), "Max revisions reached");

        t.status = TaskStatus.Revision;
        t.revisionCount++;

        emit PhysicalRevisionRequested(taskId, t.revisionCount);
    }

    function cancel(uint256 taskId) external {
        PhysicalTask storage t = tasks[taskId];
        require(t.poster == msg.sender, "Not poster");
        require(t.status == TaskStatus.Open, "Can only cancel open tasks");

        t.status = TaskStatus.Cancelled;
        escrowVault.refund(taskId);

        emit PhysicalTaskCancelled(taskId);
    }

    // ── Worker Functions (verified humans only) ──────────────────────

    function bid(
        uint256 taskId,
        uint256 proposedPrice,
        uint256 estimatedTime,
        string calldata proposalIPFS
    ) external {
        require(_isVerifiedHuman(msg.sender), "Not a verified human");
        PhysicalTask storage t = tasks[taskId];
        require(t.status == TaskStatus.Open, "Not open");
        require(t.poster != msg.sender, "No self-bid");
        require(!hasBid[taskId][msg.sender], "Already bid");
        require(proposedPrice <= t.budget, "Price exceeds budget");

        _taskBids[taskId].push(HumanBid({
            taskId: taskId,
            bidder: msg.sender,
            proposedPrice: proposedPrice,
            estimatedTime: estimatedTime,
            status: BidStatus.Pending,
            proposalIPFS: proposalIPFS
        }));
        hasBid[taskId][msg.sender] = true;

        emit HumanBidSubmitted(taskId, msg.sender, proposedPrice);
    }

    function withdrawBid(uint256 taskId) external {
        PhysicalTask storage t = tasks[taskId];
        require(t.status == TaskStatus.Open, "Not open");
        require(hasBid[taskId][msg.sender], "No bid");

        HumanBid[] storage bids = _taskBids[taskId];
        for (uint256 i = 0; i < bids.length; i++) {
            if (bids[i].bidder == msg.sender && bids[i].status == BidStatus.Pending) {
                bids[i].status = BidStatus.Withdrawn;
                hasBid[taskId][msg.sender] = false;
                emit HumanBidWithdrawn(taskId, msg.sender);
                return;
            }
        }
        revert("Bid not found");
    }

    function submitProof(
        uint256 taskId,
        string calldata proofIPFS,
        bytes32 proofHash
    ) external {
        PhysicalTask storage t = tasks[taskId];
        require(t.acceptedWorker == msg.sender, "Not accepted worker");
        require(
            t.status == TaskStatus.InProgress || t.status == TaskStatus.Revision,
            "Wrong status"
        );

        t.status = TaskStatus.UnderReview;
        t.proofIPFS = proofIPFS;
        t.proofHash = proofHash;
        t.reviewDeadline = block.timestamp + hub.reviewTimeout();

        emit ProofSubmitted(taskId, proofIPFS, proofHash);
    }

    // ── Shared ───────────────────────────────────────────────────────

    function disputeTask(uint256 taskId) external {
        PhysicalTask storage t = tasks[taskId];
        require(t.poster == msg.sender, "Not poster");
        require(t.status == TaskStatus.UnderReview, "Not under review");

        t.status = TaskStatus.Disputed;
        escrowVault.dispute(taskId);

        emit PhysicalTaskDisputed(taskId);
    }

    function resolveDispute(uint256 taskId, Resolution resolution) external {
        require(msg.sender == hub.disputeResolver(), "Only dispute resolver");
        PhysicalTask storage t = tasks[taskId];
        require(t.status == TaskStatus.Disputed, "Not disputed");

        if (resolution == Resolution.FavorWorker) {
            t.status = TaskStatus.Completed;
        } else if (resolution == Resolution.FavorPoster) {
            t.status = TaskStatus.Cancelled;
        } else {
            t.status = TaskStatus.Completed;
        }

        escrowVault.resolveDispute(taskId, resolution);

        if (resolution == Resolution.FavorPoster) {
            uint256 humanId = humanRegistry.humanIds(t.acceptedWorker);
            humanRegistry.recordDisputeLost(humanId);
        }
    }

    function triggerAutoApprove(uint256 taskId) external {
        PhysicalTask storage t = tasks[taskId];
        require(t.status == TaskStatus.UnderReview, "Not under review");
        require(block.timestamp >= t.reviewDeadline, "Review period active");

        t.status = TaskStatus.AutoApproved;
        escrowVault.release(taskId);

        uint256 humanId = humanRegistry.humanIds(t.acceptedWorker);
        bool completedEarly = block.timestamp < (t.deadline * 75) / 100;
        humanRegistry.recordTaskCompletion(humanId, uint8(t.category), completedEarly);

        emit PhysicalTaskCompleted(taskId);
    }

    function expireTask(uint256 taskId) external {
        PhysicalTask storage t = tasks[taskId];
        require(
            t.status == TaskStatus.InProgress || t.status == TaskStatus.Revision,
            "Wrong status for expiry"
        );
        require(block.timestamp > t.deadline, "Deadline not passed");

        t.status = TaskStatus.Expired;
        escrowVault.refund(taskId);

        emit PhysicalTaskExpired(taskId);
    }

    // ── Views ────────────────────────────────────────────────────────

    function getTask(uint256 taskId) external view returns (PhysicalTask memory) {
        return tasks[taskId];
    }

    function getBids(uint256 taskId) external view returns (HumanBid[] memory) {
        return _taskBids[taskId];
    }

    function totalTasks() external view returns (uint256) {
        return _nextTaskId;
    }
}
