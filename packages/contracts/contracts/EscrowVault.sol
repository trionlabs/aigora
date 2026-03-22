// SPDX-License-Identifier: MIT
pragma solidity ^0.8.27;

import "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";
import "@openzeppelin/contracts/utils/ReentrancyGuard.sol";
import "./interfaces/IDisputeResolver.sol";
import "./AigoraHub.sol";

contract EscrowVault is ReentrancyGuard {
    using SafeERC20 for IERC20;

    enum EscrowStatus {
        Locked,
        Released,
        Refunded,
        Disputed
    }

    struct Escrow {
        address depositor;
        address beneficiary;
        address token;
        uint256 amount;
        uint256 platformFee;
        EscrowStatus status;
    }

    AigoraHub public hub;
    address public taskRegistry;
    address public treasury;

    mapping(uint256 => Escrow) public escrows;

    event Deposited(
        uint256 indexed taskId,
        address indexed depositor,
        address token,
        uint256 amount,
        uint256 fee
    );
    event Released(
        uint256 indexed taskId,
        address indexed beneficiary,
        uint256 amount
    );
    event Refunded(
        uint256 indexed taskId,
        address indexed depositor,
        uint256 amount
    );
    event Disputed(uint256 indexed taskId);
    event DisputeSettled(
        uint256 indexed taskId,
        Resolution resolution,
        uint256 workerAmount,
        uint256 posterAmount
    );

    modifier onlyTaskRegistry() {
        require(msg.sender == taskRegistry, "Only TaskRegistry");
        _;
    }

    constructor(address _hub, address _treasury) {
        hub = AigoraHub(_hub);
        treasury = _treasury;
    }

    function setTaskRegistry(address _taskRegistry) external {
        require(
            hub.hasRole(hub.DEFAULT_ADMIN_ROLE(), msg.sender),
            "Only hub admin"
        );
        taskRegistry = _taskRegistry;
    }

    function setTreasury(address _treasury) external {
        require(
            hub.hasRole(hub.DEFAULT_ADMIN_ROLE(), msg.sender),
            "Only hub admin"
        );
        require(_treasury != address(0), "Zero address");
        treasury = _treasury;
    }

    // ── Core ─────────────────────────────────────────────────────────

    function deposit(
        uint256 taskId,
        address depositor,
        address token,
        uint256 amount
    ) external onlyTaskRegistry nonReentrant {
        require(escrows[taskId].depositor == address(0), "Escrow exists");
        uint256 fee = (amount * hub.platformFeeBps()) / 10000;

        IERC20(token).safeTransferFrom(depositor, address(this), amount);

        escrows[taskId] = Escrow({
            depositor: depositor,
            beneficiary: address(0),
            token: token,
            amount: amount,
            platformFee: fee,
            status: EscrowStatus.Locked
        });

        emit Deposited(taskId, depositor, token, amount, fee);
    }

    function setBeneficiary(
        uint256 taskId,
        address beneficiary
    ) external onlyTaskRegistry {
        require(escrows[taskId].status == EscrowStatus.Locked, "Not locked");
        escrows[taskId].beneficiary = beneficiary;
    }

    function release(uint256 taskId) external onlyTaskRegistry nonReentrant {
        Escrow storage e = escrows[taskId];
        require(e.status == EscrowStatus.Locked, "Not locked");
        require(e.beneficiary != address(0), "No beneficiary");

        e.status = EscrowStatus.Released;

        uint256 workerPayout = e.amount - e.platformFee;
        IERC20(e.token).safeTransfer(e.beneficiary, workerPayout);
        if (e.platformFee > 0) {
            IERC20(e.token).safeTransfer(treasury, e.platformFee);
        }

        emit Released(taskId, e.beneficiary, workerPayout);
    }

    function refund(uint256 taskId) external onlyTaskRegistry nonReentrant {
        Escrow storage e = escrows[taskId];
        require(
            e.status == EscrowStatus.Locked || e.status == EscrowStatus.Disputed,
            "Not refundable"
        );

        e.status = EscrowStatus.Refunded;
        IERC20(e.token).safeTransfer(e.depositor, e.amount);

        emit Refunded(taskId, e.depositor, e.amount);
    }

    function dispute(uint256 taskId) external onlyTaskRegistry {
        Escrow storage e = escrows[taskId];
        require(e.status == EscrowStatus.Locked, "Not locked");
        e.status = EscrowStatus.Disputed;
        emit Disputed(taskId);
    }

    // ── New: Dispute Resolution ──────────────────────────────────────

    function resolveDispute(
        uint256 taskId,
        Resolution resolution
    ) external onlyTaskRegistry nonReentrant {
        Escrow storage e = escrows[taskId];
        require(e.status == EscrowStatus.Disputed, "Not disputed");

        uint256 workerAmount;
        uint256 posterAmount;

        if (resolution == Resolution.FavorWorker) {
            e.status = EscrowStatus.Released;
            workerAmount = e.amount - e.platformFee;
            IERC20(e.token).safeTransfer(e.beneficiary, workerAmount);
            if (e.platformFee > 0) {
                IERC20(e.token).safeTransfer(treasury, e.platformFee);
            }
        } else if (resolution == Resolution.FavorPoster) {
            e.status = EscrowStatus.Refunded;
            posterAmount = e.amount;
            IERC20(e.token).safeTransfer(e.depositor, posterAmount);
        } else if (resolution == Resolution.Split) {
            e.status = EscrowStatus.Released;
            uint256 halfAmount = e.amount / 2;
            uint256 halfFee = e.platformFee / 2;
            workerAmount = halfAmount - halfFee;
            posterAmount = e.amount - halfAmount;

            IERC20(e.token).safeTransfer(e.beneficiary, workerAmount);
            IERC20(e.token).safeTransfer(e.depositor, posterAmount);
            if (halfFee > 0) {
                IERC20(e.token).safeTransfer(treasury, halfFee);
            }
        }

        emit DisputeSettled(taskId, resolution, workerAmount, posterAmount);
    }

    // ── Views ────────────────────────────────────────────────────────

    function getEscrow(uint256 taskId) external view returns (Escrow memory) {
        return escrows[taskId];
    }
}
