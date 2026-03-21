// SPDX-License-Identifier: MIT
pragma solidity ^0.8.27;

import "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";
import "./AgentRegistry.sol";
import "./ReputationManager.sol";
import "./EscrowVault.sol";
import "./AigoraHub.sol";

contract TaskRegistry {
    using SafeERC20 for IERC20;

    enum TaskCategory {
        DataCollection,
        ContentGeneration,
        CodeReview,
        DeFi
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
    }

    struct Bid {
        uint256 taskId;
        address bidder;
        uint256 proposedPrice;
        uint256 estimatedTime;
        uint256 deposit;
        uint256 expiresAt;
        BidStatus status;
    }

    AigoraHub public hub;
    AgentRegistry public agentRegistry;
    ReputationManager public reputationManager;
    EscrowVault public escrowVault;

    uint256 private _nextTaskId;
    uint256 public bidDepositAmount;

    mapping(uint256 => Task) public tasks;
    mapping(uint256 => Bid[]) private _taskBids;
    mapping(uint256 => mapping(address => bool)) public hasBid;

    event TaskPosted(
        uint256 indexed taskId,
        address indexed poster,
        TaskCategory category,
        uint256 budget
    );
    event BidSubmitted(
        uint256 indexed taskId,
        address indexed bidder,
        uint256 price
    );
    event BidAccepted(uint256 indexed taskId, address indexed bidder);
    event WorkSubmitted(uint256 indexed taskId, string deliverableIPFS);
    event TaskCompleted(uint256 indexed taskId);
    event RevisionRequested(
        uint256 indexed taskId,
        uint8 revisionCount,
        string feedbackIPFS
    );
    event TaskCancelled(uint256 indexed taskId);

    constructor(
        address _hub,
        address _agentRegistry,
        address _reputationManager,
        address _escrowVault,
        uint256 _bidDeposit
    ) {
        hub = AigoraHub(_hub);
        agentRegistry = AgentRegistry(_agentRegistry);
        reputationManager = ReputationManager(_reputationManager);
        escrowVault = EscrowVault(_escrowVault);
        bidDepositAmount = _bidDeposit;
    }

    function postTask(
        string calldata specIPFS,
        uint256 budget,
        uint256 deadline,
        TaskCategory category,
        uint256 minReputation,
        address paymentToken
    ) external returns (uint256) {
        require(agentRegistry.isRegistered(msg.sender), "Not registered");
        require(deadline > block.timestamp, "Invalid deadline");
        require(budget > 0, "Budget must be positive");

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
            reviewDeadline: 0
        });

        // Transfer budget from poster to this contract, then deposit in escrow
        IERC20(paymentToken).safeTransferFrom(msg.sender, address(this), budget);
        IERC20(paymentToken).forceApprove(address(escrowVault), budget);
        escrowVault.deposit(taskId, address(this), paymentToken, budget);

        emit TaskPosted(taskId, msg.sender, category, budget);
        return taskId;
    }

    function bid(
        uint256 taskId,
        uint256 proposedPrice,
        uint256 estimatedTime
    ) external {
        Task storage t = tasks[taskId];
        require(t.status == TaskStatus.Open, "Not open");
        require(agentRegistry.isRegistered(msg.sender), "Not registered");
        require(!hasBid[taskId][msg.sender], "Already bid");
        require(
            reputationManager.meetsThreshold(msg.sender, t.minReputation),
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
                status: BidStatus.Pending
            })
        );
        hasBid[taskId][msg.sender] = true;

        emit BidSubmitted(taskId, msg.sender, proposedPrice);
    }

    function acceptBid(uint256 taskId, address bidder) external {
        Task storage t = tasks[taskId];
        require(t.poster == msg.sender, "Not poster");
        require(t.status == TaskStatus.Open, "Not open");

        t.status = TaskStatus.InProgress;
        t.acceptedBidder = bidder;
        escrowVault.setBeneficiary(taskId, bidder);

        Bid[] storage bids = _taskBids[taskId];
        for (uint256 i = 0; i < bids.length; i++) {
            if (bids[i].bidder == bidder) {
                bids[i].status = BidStatus.Accepted;
            } else {
                bids[i].status = BidStatus.Rejected;
                if (bids[i].deposit > 0) {
                    IERC20(t.paymentToken).safeTransfer(
                        bids[i].bidder,
                        bids[i].deposit
                    );
                }
            }
        }

        emit BidAccepted(taskId, bidder);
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

        t.status = TaskStatus.UnderReview;
        t.deliverableIPFS = deliverableIPFS;
        t.reviewDeadline = block.timestamp + hub.reviewTimeout();

        emit WorkSubmitted(taskId, deliverableIPFS);
    }

    function approve(uint256 taskId) external {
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

        emit RevisionRequested(taskId, t.revisionCount, feedbackIPFS);
    }

    function triggerAutoApprove(uint256 taskId) external {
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

    function cancel(uint256 taskId) external {
        Task storage t = tasks[taskId];
        require(t.poster == msg.sender, "Not poster");
        require(t.status == TaskStatus.Open, "Can only cancel open tasks");

        t.status = TaskStatus.Cancelled;
        escrowVault.refund(taskId);

        // Refund goes to this contract (depositor), forward to poster
        uint256 refundBalance = IERC20(t.paymentToken).balanceOf(address(this));
        if (refundBalance >= t.budget) {
            IERC20(t.paymentToken).safeTransfer(t.poster, t.budget);
        }

        Bid[] storage bids = _taskBids[taskId];
        for (uint256 i = 0; i < bids.length; i++) {
            if (bids[i].deposit > 0 && bids[i].status == BidStatus.Pending) {
                IERC20(t.paymentToken).safeTransfer(
                    bids[i].bidder,
                    bids[i].deposit
                );
            }
        }

        emit TaskCancelled(taskId);
    }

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

    function getTask(uint256 taskId) external view returns (Task memory) {
        return tasks[taskId];
    }

    function getBids(uint256 taskId) external view returns (Bid[] memory) {
        return _taskBids[taskId];
    }

    function totalTasks() external view returns (uint256) {
        return _nextTaskId;
    }
}
