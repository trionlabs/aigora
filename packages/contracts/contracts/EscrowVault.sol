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
    address public treasury;

    // Multi-registry: any authorized registry can manage escrows
    mapping(address => bool) public authorizedRegistries;
    // Namespaced keys: keccak256(registry, taskId) prevents ID collisions
    mapping(bytes32 => Escrow) public escrows;

    event Deposited(
        bytes32 indexed escrowId,
        address indexed depositor,
        address token,
        uint256 amount,
        uint256 fee
    );
    event Released(
        bytes32 indexed escrowId,
        address indexed beneficiary,
        uint256 amount
    );
    event Refunded(
        bytes32 indexed escrowId,
        address indexed depositor,
        uint256 amount
    );
    event Disputed(bytes32 indexed escrowId);
    event DisputeSettled(
        bytes32 indexed escrowId,
        Resolution resolution,
        uint256 workerAmount,
        uint256 posterAmount
    );

    modifier onlyAuthorizedRegistry() {
        require(authorizedRegistries[msg.sender], "Not authorized registry");
        _;
    }

    constructor(address _hub, address _treasury) {
        hub = AigoraHub(_hub);
        treasury = _treasury;
    }

    function setAuthorizedRegistry(address registry, bool authorized) external {
        require(
            hub.hasRole(hub.DEFAULT_ADMIN_ROLE(), msg.sender),
            "Only hub admin"
        );
        authorizedRegistries[registry] = authorized;
    }

    // Backwards compat: setTaskRegistry authorizes a single registry
    function setTaskRegistry(address _taskRegistry) external {
        require(
            hub.hasRole(hub.DEFAULT_ADMIN_ROLE(), msg.sender),
            "Only hub admin"
        );
        authorizedRegistries[_taskRegistry] = true;
    }

    function setTreasury(address _treasury) external {
        require(
            hub.hasRole(hub.DEFAULT_ADMIN_ROLE(), msg.sender),
            "Only hub admin"
        );
        require(_treasury != address(0), "Zero address");
        treasury = _treasury;
    }

    // Compute namespaced escrow ID from registry + taskId
    function computeEscrowId(address registry, uint256 taskId) public pure returns (bytes32) {
        return keccak256(abi.encodePacked(registry, taskId));
    }

    // ── Core ─────────────────────────────────────────────────────────

    function deposit(
        uint256 taskId,
        address depositor,
        address token,
        uint256 amount
    ) external onlyAuthorizedRegistry nonReentrant {
        bytes32 escrowId = computeEscrowId(msg.sender, taskId);
        require(escrows[escrowId].depositor == address(0), "Escrow exists");
        uint256 fee = (amount * hub.platformFeeBps()) / 10000;

        IERC20(token).safeTransferFrom(depositor, address(this), amount);

        escrows[escrowId] = Escrow({
            depositor: depositor,
            beneficiary: address(0),
            token: token,
            amount: amount,
            platformFee: fee,
            status: EscrowStatus.Locked
        });

        emit Deposited(escrowId, depositor, token, amount, fee);
    }

    function setBeneficiary(
        uint256 taskId,
        address beneficiary
    ) external onlyAuthorizedRegistry {
        bytes32 escrowId = computeEscrowId(msg.sender, taskId);
        require(escrows[escrowId].status == EscrowStatus.Locked, "Not locked");
        escrows[escrowId].beneficiary = beneficiary;
    }

    function release(uint256 taskId) external onlyAuthorizedRegistry nonReentrant {
        bytes32 escrowId = computeEscrowId(msg.sender, taskId);
        Escrow storage e = escrows[escrowId];
        require(e.status == EscrowStatus.Locked, "Not locked");
        require(e.beneficiary != address(0), "No beneficiary");

        e.status = EscrowStatus.Released;

        uint256 workerPayout = e.amount - e.platformFee;
        IERC20(e.token).safeTransfer(e.beneficiary, workerPayout);
        if (e.platformFee > 0) {
            IERC20(e.token).safeTransfer(treasury, e.platformFee);
        }

        emit Released(escrowId, e.beneficiary, workerPayout);
    }

    function refund(uint256 taskId) external onlyAuthorizedRegistry nonReentrant {
        bytes32 escrowId = computeEscrowId(msg.sender, taskId);
        Escrow storage e = escrows[escrowId];
        require(
            e.status == EscrowStatus.Locked || e.status == EscrowStatus.Disputed,
            "Not refundable"
        );

        e.status = EscrowStatus.Refunded;
        IERC20(e.token).safeTransfer(e.depositor, e.amount);

        emit Refunded(escrowId, e.depositor, e.amount);
    }

    function dispute(uint256 taskId) external onlyAuthorizedRegistry {
        bytes32 escrowId = computeEscrowId(msg.sender, taskId);
        Escrow storage e = escrows[escrowId];
        require(e.status == EscrowStatus.Locked, "Not locked");
        e.status = EscrowStatus.Disputed;
        emit Disputed(escrowId);
    }

    function resolveDispute(
        uint256 taskId,
        Resolution resolution
    ) external onlyAuthorizedRegistry nonReentrant {
        bytes32 escrowId = computeEscrowId(msg.sender, taskId);
        Escrow storage e = escrows[escrowId];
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

        emit DisputeSettled(escrowId, resolution, workerAmount, posterAmount);
    }

    // ── Views ────────────────────────────────────────────────────────

    function getEscrow(uint256 taskId) external view returns (Escrow memory) {
        // Legacy: compute from msg.sender for backwards compat
        // For direct queries, use getEscrowById
        return escrows[computeEscrowId(msg.sender, taskId)];
    }

    function getEscrowById(bytes32 escrowId) external view returns (Escrow memory) {
        return escrows[escrowId];
    }

    function getEscrowFor(address registry, uint256 taskId) external view returns (Escrow memory) {
        return escrows[computeEscrowId(registry, taskId)];
    }
}
