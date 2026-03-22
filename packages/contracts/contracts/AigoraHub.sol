// SPDX-License-Identifier: MIT
pragma solidity ^0.8.27;

import "@openzeppelin/contracts/access/AccessControl.sol";

contract AigoraHub is AccessControl {
    bytes32 public constant OPERATOR_ROLE = keccak256("OPERATOR_ROLE");

    address public taskRegistry;
    address public humanTaskRegistry;
    address public escrowVault;
    address public identityRegistry; // ERC-8004
    address public reputationRegistry; // ERC-8004
    address public humanRegistry;
    address public disputeResolver;
    address public paymaster;

    uint256 public platformFeeBps; // basis points (250 = 2.5%)
    uint256 public maxRevisions;
    uint256 public reviewTimeout; // seconds

    event ContractUpdated(string name, address addr);
    event ConfigUpdated(string key, uint256 value);

    constructor(
        uint256 _feeBps,
        uint256 _maxRevisions,
        uint256 _reviewTimeout
    ) {
        _grantRole(DEFAULT_ADMIN_ROLE, msg.sender);
        _grantRole(OPERATOR_ROLE, msg.sender);
        platformFeeBps = _feeBps;
        maxRevisions = _maxRevisions;
        reviewTimeout = _reviewTimeout;
    }

    function setContract(
        string calldata name,
        address addr
    ) external onlyRole(DEFAULT_ADMIN_ROLE) {
        require(addr != address(0), "Zero address");
        bytes32 nameHash = keccak256(bytes(name));
        if (nameHash == keccak256("taskRegistry")) taskRegistry = addr;
        else if (nameHash == keccak256("escrowVault")) escrowVault = addr;
        else if (nameHash == keccak256("identityRegistry")) identityRegistry = addr;
        else if (nameHash == keccak256("reputationRegistry"))
            reputationRegistry = addr;
        else if (nameHash == keccak256("disputeResolver"))
            disputeResolver = addr;
        else if (nameHash == keccak256("paymaster")) paymaster = addr;
        else if (nameHash == keccak256("humanTaskRegistry"))
            humanTaskRegistry = addr;
        else if (nameHash == keccak256("humanRegistry"))
            humanRegistry = addr;
        else revert("Unknown contract");
        emit ContractUpdated(name, addr);
    }

    function setPlatformFeeBps(
        uint256 _feeBps
    ) external onlyRole(DEFAULT_ADMIN_ROLE) {
        require(_feeBps <= 1000, "Fee too high"); // max 10%
        platformFeeBps = _feeBps;
        emit ConfigUpdated("platformFeeBps", _feeBps);
    }

    function setMaxRevisions(
        uint256 _max
    ) external onlyRole(DEFAULT_ADMIN_ROLE) {
        maxRevisions = _max;
        emit ConfigUpdated("maxRevisions", _max);
    }

    function setReviewTimeout(
        uint256 _timeout
    ) external onlyRole(DEFAULT_ADMIN_ROLE) {
        reviewTimeout = _timeout;
        emit ConfigUpdated("reviewTimeout", _timeout);
    }
}
