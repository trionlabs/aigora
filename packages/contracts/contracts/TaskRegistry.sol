// SPDX-License-Identifier: MIT
pragma solidity ^0.8.27;

import "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";
import "@openzeppelin/contracts/utils/ReentrancyGuard.sol";
import "./interfaces/IERC8004Identity.sol";
import "./interfaces/IERC8004Reputation.sol";
import "./interfaces/IDisputeResolver.sol";
import "./EscrowVault.sol";
import "./AigoraHub.sol";

contract TaskRegistry is ReentrancyGuard {
    using SafeERC20 for IERC20;

    enum TaskCategory {
        DataCollection,
        ContentGeneration,
        CodeReview,
        DeFi,
        Design,
        Research,
        Marketing,
        Other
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
    enum BidStatus {
        Pending,
        Accepted,
        Rejected,
        Withdrawn
    }

    struct Task {
        uint256 id;
        address poster;
        uint256 budget;
        address paymentToken;
        uint256 deadline;
        TaskCategory category;
        uint256 minReputation;
        TaskStatus status;
        string specIPFS;
        address acceptedBidder;
        string deliverableIPFS;
        uint8 revisionCount;
        uint256 reviewDeadline;
        uint256 submissionDeadline;
    }

    struct Bid {
        uint256 taskId;
        address bidder;
        uint256 proposedPrice;
        uint256 estimatedTime;
        uint256 deposit;
        uint256 expiresAt;
        BidStatus status;
        string proposalIPFS;
    }

    AigoraHub public hub;
    IERC8004Identity public identityRegistry;
    IERC8004Reputation public reputationRegistry;
    EscrowVault public escrowVault;

    uint256 private _nextTaskId;
    uint256 public bidDepositAmount;

    mapping(uint256 => Task) public tasks;
    mapping(uint256 => Bid[]) private _taskBids;
    mapping(uint256 => mapping(address => bool)) public hasBid;

    // ERC-8004 agent ID mapping (1-indexed internally: stored as agentId + 1)
    // 0 = not set, N = agentId is N-1
    mapping(address => uint256) private _agentIdPlusOne;

    event TaskPosted(
        uint256 indexed taskId,
        address indexed poster,
        TaskCategory category,
        uint256 budget,
        uint256 deadline,
        address paymentToken,
        string specIPFS,
        uint256 minReputation
    );
    event BidSubmitted(
        uint256 indexed taskId,
        address indexed bidder,
        uint256 price,
        string proposalIPFS
    );
    event BidAccepted(uint256 indexed taskId, address indexed bidder, uint256 submissionDeadline);
    event BidWithdrawn(uint256 indexed taskId, address indexed bidder);
    event WorkSubmitted(uint256 indexed taskId, string deliverableIPFS);
    event TaskCompleted(uint256 indexed taskId);
    event RevisionRequested(
        uint256 indexed taskId,
        uint8 revisionCount,
        string feedbackIPFS
    );
    event TaskCancelled(uint256 indexed taskId);
    event TaskExpired(uint256 indexed taskId);
    event TaskSubmissionExpired(uint256 indexed taskId);
    event TaskDisputed(uint256 indexed taskId, address indexed disputedBy);
    event DisputeResolved(uint256 indexed taskId, Resolution resolution);

    constructor(
        address _hub,
        address _identityRegistry,
        address _reputationRegistry,
        address _escrowVault,
        uint256 _bidDeposit
    ) {
        hub = AigoraHub(_hub);
        identityRegistry = IERC8004Identity(_identityRegistry);
        reputationRegistry = IERC8004Reputation(_reputationRegistry);
        escrowVault = EscrowVault(_escrowVault);
        bidDepositAmount = _bidDeposit;
    }

    // ── Agent ID Management ─────────────────────────────────────────

    function setAgentId(uint256 agentId) external {
        require(
            identityRegistry.isAuthorizedOrOwner(msg.sender, agentId),
            "Not agent owner"
        );
        _agentIdPlusOne[msg.sender] = agentId + 1;
    }

    function hasAgentId(address addr) public view returns (bool) {
        return _agentIdPlusOne[addr] != 0;
    }

    function getAgentId(address addr) public view returns (uint256) {
        require(_agentIdPlusOne[addr] != 0, "Agent ID not set");
        return _agentIdPlusOne[addr] - 1;
    }

    // ── Reputation Helper ───────────────────────────────────────────

    function _meetsReputation(
        address agent,
        uint256 minReputation
    ) internal view returns (bool) {
        if (minReputation == 0) return true;

        uint256 agentId = getAgentId(agent);
        address[] memory clients = reputationRegistry.getClients(agentId);
        if (clients.length == 0) return false; // No feedback = unproven, fails threshold

        (, int128 summaryValue, ) = reputationRegistry.getSummary(
            agentId,
            clients,
            "starred",
            ""
        );
        return summaryValue >= int128(int256(minReputation));
    }

    // ── Core Functions ───────────────────────────────────────────────

    function postTask(
        string calldata specIPFS,
        uint256 budget,
        uint256 deadline,
        TaskCategory category,
        uint256 minReputation,
        address paymentToken
    ) external nonReentrant returns (uint256) {
        require(deadline > block.timestamp, "Invalid deadline");
        require(budget > 0, "Budget must be positive");
        require(bytes(specIPFS).length > 0, "Empty spec IPFS");

        uint256 taskId = _nextTaskId++;
        tasks[taskId] = Task({
            id: taskId,
            poster: msg.sender,
            budget: budget,
            paymentToken: paymentToken,
            deadline: deadline,
            category: category,
            minReputation: minReputation,
            status: TaskStatus.Open,
            specIPFS: specIPFS,
            acceptedBidder: address(0),
            deliverableIPFS: "",
            revisionCount: 0,
            reviewDeadline: 0,
            submissionDeadline: 0
        });

        IERC20(paymentToken).safeTransferFrom(msg.sender, address(this), budget);
        IERC20(paymentToken).forceApprove(address(escrowVault), budget);
        escrowVault.deposit(taskId, address(this), paymentToken, budget);

        emit TaskPosted(taskId, msg.sender, category, budget, deadline, paymentToken, specIPFS, minReputation);
        return taskId;
    }

    function bid(
        uint256 taskId,
        uint256 proposedPrice,
        uint256 estimatedTime,
        string calldata proposalIPFS
    ) external nonReentrant {
        Task storage t = tasks[taskId];
        require(t.status == TaskStatus.Open, "Not open");
        require(hasAgentId(msg.sender), "Set agentId first");
        require(t.poster != msg.sender, "No self-bid");
        require(!hasBid[taskId][msg.sender], "Already bid");
        require(
            _meetsReputation(msg.sender, t.minReputation),
            "Insufficient reputation"
        );
        require(proposedPrice <= t.budget, "Price exceeds budget");

        if (bidDepositAmount > 0) {
            IERC20(t.paymentToken).safeTransferFrom(
                msg.sender,
                address(this),
                bidDepositAmount
            );
        }

        _taskBids[taskId].push(
            Bid({
                taskId: taskId,
                bidder: msg.sender,
                proposedPrice: proposedPrice,
                estimatedTime: estimatedTime,
                deposit: bidDepositAmount,
                expiresAt: t.deadline,
                status: BidStatus.Pending,
                proposalIPFS: proposalIPFS
            })
        );
        hasBid[taskId][msg.sender] = true;

        emit BidSubmitted(taskId, msg.sender, proposedPrice, proposalIPFS);
    }

    function withdrawBid(uint256 taskId) external nonReentrant {
        Task storage t = tasks[taskId];
        require(t.status == TaskStatus.Open, "Not open");
        require(hasBid[taskId][msg.sender], "No bid");

        Bid[] storage bids = _taskBids[taskId];
        for (uint256 i = 0; i < bids.length; i++) {
            if (bids[i].bidder == msg.sender && bids[i].status == BidStatus.Pending) {
                bids[i].status = BidStatus.Withdrawn;
                if (bids[i].deposit > 0) {
                    IERC20(t.paymentToken).safeTransfer(msg.sender, bids[i].deposit);
                    bids[i].deposit = 0;
                }
                hasBid[taskId][msg.sender] = false;
                emit BidWithdrawn(taskId, msg.sender);
                return;
            }
        }
        revert("Bid not found");
    }

    function acceptBid(uint256 taskId, address bidder) external nonReentrant {
        Task storage t = tasks[taskId];
        require(t.poster == msg.sender, "Not poster");
        require(t.status == TaskStatus.Open, "Not open");
        require(hasBid[taskId][bidder], "No bid from bidder");

        t.status = TaskStatus.InProgress;
        t.acceptedBidder = bidder;
        t.submissionDeadline = block.timestamp + hub.submissionTimeout();
        escrowVault.setBeneficiary(taskId, bidder);

        Bid[] storage bids = _taskBids[taskId];
        for (uint256 i = 0; i < bids.length; i++) {
            if (bids[i].bidder == bidder) {
                bids[i].status = BidStatus.Accepted;
            } else if (bids[i].status == BidStatus.Pending) {
                bids[i].status = BidStatus.Rejected;
                if (bids[i].deposit > 0) {
                    IERC20(t.paymentToken).safeTransfer(
                        bids[i].bidder,
                        bids[i].deposit
                    );
                }
            }
        }

        emit BidAccepted(taskId, bidder, t.submissionDeadline);
    }

    function submitWork(
        uint256 taskId,
        string calldata deliverableIPFS
    ) external {
        Task storage t = tasks[taskId];
        require(t.acceptedBidder == msg.sender, "Not accepted bidder");
        require(
            t.status == TaskStatus.InProgress ||
                t.status == TaskStatus.Revision,
            "Wrong status"
        );
        require(block.timestamp <= t.submissionDeadline, "Submission deadline passed");

        t.status = TaskStatus.UnderReview;
        t.deliverableIPFS = deliverableIPFS;
        t.reviewDeadline = block.timestamp + hub.reviewTimeout();

        emit WorkSubmitted(taskId, deliverableIPFS);
    }

    function approve(uint256 taskId) external nonReentrant {
        Task storage t = tasks[taskId];
        require(t.poster == msg.sender, "Not poster");
        require(t.status == TaskStatus.UnderReview, "Not under review");

        t.status = TaskStatus.Completed;
        escrowVault.release(taskId);
        _refundBidDeposit(taskId, t.acceptedBidder, t.paymentToken);

        emit TaskCompleted(taskId);
    }

    function requestRevision(
        uint256 taskId,
        string calldata feedbackIPFS
    ) external {
        Task storage t = tasks[taskId];
        require(t.poster == msg.sender, "Not poster");
        require(t.status == TaskStatus.UnderReview, "Not under review");
        require(t.revisionCount < hub.maxRevisions(), "Max revisions reached");

        t.status = TaskStatus.Revision;
        t.revisionCount++;
        // Reset submission deadline so worker has full time to address revision
        t.submissionDeadline = block.timestamp + hub.submissionTimeout();

        emit RevisionRequested(taskId, t.revisionCount, feedbackIPFS);
    }

    function triggerAutoApprove(uint256 taskId) external nonReentrant {
        Task storage t = tasks[taskId];
        require(t.status == TaskStatus.UnderReview, "Not under review");
        require(
            block.timestamp >= t.reviewDeadline,
            "Review period active"
        );

        t.status = TaskStatus.AutoApproved;
        escrowVault.release(taskId);
        _refundBidDeposit(taskId, t.acceptedBidder, t.paymentToken);

        emit TaskCompleted(taskId);
    }

    function cancel(uint256 taskId) external nonReentrant {
        Task storage t = tasks[taskId];
        require(t.poster == msg.sender, "Not poster");
        require(
            t.status == TaskStatus.Open ||
            ((t.status == TaskStatus.InProgress || t.status == TaskStatus.Revision) &&
             t.submissionDeadline > 0 && block.timestamp > t.submissionDeadline),
            "Cannot cancel"
        );

        bool isOverdue = t.status != TaskStatus.Open;
        t.status = TaskStatus.Cancelled;
        escrowVault.refund(taskId);

        // escrow refunds to depositor (this contract) — forward to poster
        IERC20(t.paymentToken).safeTransfer(t.poster, t.budget);

        // Refund pending bidders' deposits (Open cancellation)
        // For overdue cancellation: accepted worker forfeits deposit (abandonment penalty)
        Bid[] storage bids = _taskBids[taskId];
        for (uint256 i = 0; i < bids.length; i++) {
            if (bids[i].deposit > 0) {
                if (!isOverdue && bids[i].status == BidStatus.Pending) {
                    // Open task: refund all pending bidders
                    IERC20(t.paymentToken).safeTransfer(bids[i].bidder, bids[i].deposit);
                    bids[i].deposit = 0;
                }
                // Overdue task: accepted worker's deposit stays in contract (penalty)
                // It can be swept by admin via setBidDepositAmount or future governance
            }
        }

        emit TaskCancelled(taskId);
    }

    // ── Expiry ──────────────────────────────────────────────────────

    function expireTask(uint256 taskId) external nonReentrant {
        Task storage t = tasks[taskId];
        require(
            t.status == TaskStatus.InProgress ||
                t.status == TaskStatus.Revision,
            "Wrong status for expiry"
        );
        require(block.timestamp > t.deadline, "Deadline not passed");

        t.status = TaskStatus.Expired;
        escrowVault.refund(taskId);

        // Forward refund to poster
        IERC20(t.paymentToken).safeTransfer(t.poster, t.budget);

        // Refund accepted bidder's deposit
        _refundBidDeposit(taskId, t.acceptedBidder, t.paymentToken);

        emit TaskExpired(taskId);
    }

    function expireSubmission(uint256 taskId) external nonReentrant {
        Task storage t = tasks[taskId];
        require(
            t.status == TaskStatus.InProgress ||
                t.status == TaskStatus.Revision,
            "Wrong status"
        );
        require(t.submissionDeadline > 0 && block.timestamp > t.submissionDeadline, "Not overdue");

        t.status = TaskStatus.Expired;
        escrowVault.refund(taskId);
        IERC20(t.paymentToken).safeTransfer(t.poster, t.budget);
        // Worker bid deposit NOT refunded (abandonment penalty)

        emit TaskSubmissionExpired(taskId);
    }

    // ── Dispute ─────────────────────────────────────────────────────

    function disputeTask(uint256 taskId) external {
        Task storage t = tasks[taskId];
        require(
            msg.sender == t.poster || msg.sender == t.acceptedBidder,
            "Not poster or worker"
        );
        require(t.status == TaskStatus.UnderReview, "Not under review");

        t.status = TaskStatus.Disputed;
        escrowVault.dispute(taskId);

        // Register dispute in DisputeResolver if configured
        address resolver = hub.disputeResolver();
        if (resolver != address(0)) {
            IDisputeResolver(resolver).initiateDispute(taskId);
        }

        emit TaskDisputed(taskId, msg.sender);
    }

    function resolveDispute(
        uint256 taskId,
        Resolution resolution
    ) external nonReentrant {
        require(
            msg.sender == hub.disputeResolver(),
            "Only dispute resolver"
        );
        Task storage t = tasks[taskId];
        require(t.status == TaskStatus.Disputed, "Not disputed");

        // Snapshot balance before escrow settlement — any funds sent to
        // this contract (depositor) need to be forwarded to the poster.
        uint256 balBefore = IERC20(t.paymentToken).balanceOf(address(this));
        escrowVault.resolveDispute(taskId, resolution);
        uint256 received = IERC20(t.paymentToken).balanceOf(address(this)) - balBefore;

        // Forward poster's portion (FavorPoster=full, Split=half, FavorWorker=0)
        if (received > 0) {
            IERC20(t.paymentToken).safeTransfer(t.poster, received);
        }

        t.status = resolution == Resolution.FavorPoster
            ? TaskStatus.Cancelled
            : TaskStatus.Completed;

        // Bid deposit is anti-spam, not a penalty — always refund
        _refundBidDeposit(taskId, t.acceptedBidder, t.paymentToken);

        emit DisputeResolved(taskId, resolution);
    }

    // ── Internal ─────────────────────────────────────────────────────

    function _refundBidDeposit(
        uint256 taskId,
        address bidder,
        address token
    ) internal {
        Bid[] storage bids = _taskBids[taskId];
        for (uint256 i = 0; i < bids.length; i++) {
            if (bids[i].bidder == bidder && bids[i].deposit > 0) {
                IERC20(token).safeTransfer(bidder, bids[i].deposit);
                bids[i].deposit = 0;
                break;
            }
        }
    }

    // ── Views ────────────────────────────────────────────────────────

    function getTask(uint256 taskId) external view returns (Task memory) {
        return tasks[taskId];
    }

    function getBids(uint256 taskId) external view returns (Bid[] memory) {
        return _taskBids[taskId];
    }

    function totalTasks() external view returns (uint256) {
        return _nextTaskId;
    }

    function setBidDepositAmount(uint256 _amount) external {
        require(
            AigoraHub(hub).hasRole(AigoraHub(hub).DEFAULT_ADMIN_ROLE(), msg.sender),
            "Only hub admin"
        );
        bidDepositAmount = _amount;
    }
}
