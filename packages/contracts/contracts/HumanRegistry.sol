// SPDX-License-Identifier: MIT
pragma solidity ^0.8.27;

import "@openzeppelin/contracts/token/ERC721/ERC721.sol";
import "./interfaces/ISelfVerifier.sol";
import "./AigoraHub.sol";

/// @title HumanRegistry - Soulbound identity + badges for verified humans
/// @notice ERC-721 where tokens are non-transferable after mint.
///         Registration requires Self Protocol verification.
///         Badges are auto-awarded by authorized granters (e.g., HumanTaskRegistry).
contract HumanRegistry is ERC721 {

    struct Badge {
        string key;
        string value;
        uint256 earnedAt;
    }

    ISelfVerifier public selfVerifier;
    AigoraHub public hub;

    uint256 private _nextHumanId;
    mapping(address => uint256) public humanIds;
    mapping(uint256 => Badge[]) private _badges;
    mapping(uint256 => mapping(string => bool)) public hasBadge;
    mapping(address => bool) public badgeGranters;

    // Counters for gas-efficient badge checks
    mapping(uint256 => uint256) public tasksCompleted;
    mapping(uint256 => mapping(uint8 => uint256)) public categoryCompletions;
    mapping(uint256 => uint256) public earlyCompletions;
    mapping(uint256 => uint256) public disputesLost;

    event HumanRegistered(address indexed human, uint256 indexed humanId);
    event BadgeAwarded(uint256 indexed humanId, string key, string value);
    event GranterUpdated(address indexed granter, bool authorized);

    error NotVerified();
    error AlreadyRegistered();
    error NotAuthorizedGranter();
    error SoulboundTransfer();

    constructor(
        address _selfVerifier,
        address _hub
    ) ERC721("Aigora Human", "HUMAN") {
        selfVerifier = ISelfVerifier(_selfVerifier);
        hub = AigoraHub(_hub);
    }

    // ── Soulbound: block transfers after mint ────────────────────────

    function _update(
        address to,
        uint256 tokenId,
        address auth
    ) internal override returns (address) {
        address from = _ownerOf(tokenId);
        // Allow minting (from == address(0)), block transfers
        if (from != address(0) && to != address(0)) revert SoulboundTransfer();
        return super._update(to, tokenId, auth);
    }

    // ── Registration ─────────────────────────────────────────────────

    function register() external returns (uint256) {
        if (!selfVerifier.isVerified(msg.sender)) revert NotVerified();
        if (humanIds[msg.sender] != 0) revert AlreadyRegistered();

        _nextHumanId++;
        uint256 humanId = _nextHumanId;
        humanIds[msg.sender] = humanId;

        _mint(msg.sender, humanId);

        // Auto-award verified_human badge
        _awardBadge(humanId, "verified_human", "Self Protocol KYC");

        emit HumanRegistered(msg.sender, humanId);
        return humanId;
    }

    // ── Badges ───────────────────────────────────────────────────────

    function setAuthorizedGranter(address granter, bool authorized) external {
        require(
            hub.hasRole(hub.DEFAULT_ADMIN_ROLE(), msg.sender),
            "Only hub admin"
        );
        badgeGranters[granter] = authorized;
        emit GranterUpdated(granter, authorized);
    }

    function awardBadge(uint256 humanId, string calldata key, string calldata value) external {
        if (!badgeGranters[msg.sender]) revert NotAuthorizedGranter();
        _awardBadge(humanId, key, value);
    }

    function _awardBadge(uint256 humanId, string memory key, string memory value) internal {
        if (hasBadge[humanId][key]) return; // idempotent
        _badges[humanId].push(Badge({ key: key, value: value, earnedAt: block.timestamp }));
        hasBadge[humanId][key] = true;
        emit BadgeAwarded(humanId, key, value);
    }

    // Called by HumanTaskRegistry after task completion to update counters + check milestones
    function recordTaskCompletion(
        uint256 humanId,
        uint8 category,
        bool completedEarly
    ) external {
        if (!badgeGranters[msg.sender]) revert NotAuthorizedGranter();

        tasksCompleted[humanId]++;
        categoryCompletions[humanId][category]++;
        if (completedEarly) earlyCompletions[humanId]++;

        // Check badge milestones
        if (tasksCompleted[humanId] == 1) {
            _awardBadge(humanId, "first_task", "Completed first task");
        }
        if (categoryCompletions[humanId][2] >= 5) { // PackageDelivery = 2
            _awardBadge(humanId, "reliable_deliverer", "5+ deliveries");
        }
        if (categoryCompletions[humanId][1] >= 5) { // StorefrontVerification = 1
            _awardBadge(humanId, "eagle_eye", "5+ verifications");
        }
        if (earlyCompletions[humanId] >= 3) {
            _awardBadge(humanId, "speed_runner", "3+ early completions");
        }
        if (tasksCompleted[humanId] >= 10) {
            _awardBadge(humanId, "trusted_worker", "10+ tasks completed");
        }
        if (tasksCompleted[humanId] >= 20 && disputesLost[humanId] == 0) {
            _awardBadge(humanId, "dispute_free", "20+ tasks, 0 disputes lost");
        }
    }

    function recordDisputeLost(uint256 humanId) external {
        if (!badgeGranters[msg.sender]) revert NotAuthorizedGranter();
        disputesLost[humanId]++;
    }

    // ── Views ────────────────────────────────────────────────────────

    function isRegistered(address human) external view returns (bool) {
        return humanIds[human] != 0;
    }

    function getHumanId(address human) external view returns (uint256) {
        return humanIds[human];
    }

    function getBadges(uint256 humanId) external view returns (Badge[] memory) {
        return _badges[humanId];
    }

    function hasBadgeByKey(uint256 humanId, string calldata key) external view returns (bool) {
        return hasBadge[humanId][key];
    }

    function totalHumans() external view returns (uint256) {
        return _nextHumanId;
    }
}
