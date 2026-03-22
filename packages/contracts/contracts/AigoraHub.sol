// SPDX-License-Identifier: MIT
pragma solidity ^0.8.27;

import "@openzeppelin/contracts/access/AccessControl.sol";

contract AigoraHub is AccessControl {
    bytes32 public constant OPERATOR_ROLE = keccak256("OPERATOR_ROLE");

    address public taskRegistry;
    address public escrowVault;
    address public identityRegistry; // ERC-8004
    address public reputationRegistry; // ERC-8004
    address public disputeResolver;
    address public paymaster;

    uint256 public platformFeeBps; // basis points (250 = 2.5%)
    uint256 public maxRevisions;
    uint256 public reviewTimeout; // seconds
    uint256 public submissionTimeout; // seconds after bid acceptance for worker to submit

    event ContractUpdated(string name, address addr);
    event ConfigUpdated(string key, uint256 value);

    constructor(
        uint256 _feeBps,
        uint256 _maxRevisions,
        uint256 _reviewTimeout,
        uint256 _submissionTimeout
    ) {
        _grantRole(DEFAULT_ADMIN_ROLE, msg.sender);
        _grantRole(OPERATOR_ROLE, msg.sender);
        require(_feeBps <= 1000, "Fee too high");
        platformFeeBps = _feeBps;
        require(_maxRevisions >= 1 && _maxRevisions <= 10, "Revisions OOB");
        maxRevisions = _maxRevisions;
        require(_reviewTimeout >= 3600 && _reviewTimeout <= 604800, "Review timeout OOB");
        reviewTimeout = _reviewTimeout;
        require(_submissionTimeout >= 3600 && _submissionTimeout <= 2592000, "Submission timeout OOB");
        submissionTimeout = _submissionTimeout;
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
        require(_max >= 1 && _max <= 10, "Revisions OOB");
        maxRevisions = _max;
        emit ConfigUpdated("maxRevisions", _max);
    }

    function setReviewTimeout(
        uint256 _timeout
    ) external onlyRole(DEFAULT_ADMIN_ROLE) {
        require(_timeout >= 3600 && _timeout <= 604800, "Review timeout OOB");
        reviewTimeout = _timeout;
        emit ConfigUpdated("reviewTimeout", _timeout);
    }

    function setSubmissionTimeout(
        uint256 _timeout
    ) external onlyRole(DEFAULT_ADMIN_ROLE) {
        require(_timeout >= 3600 && _timeout <= 2592000, "Submission timeout OOB");
        submissionTimeout = _timeout;
        emit ConfigUpdated("submissionTimeout", _timeout);
    }
}
