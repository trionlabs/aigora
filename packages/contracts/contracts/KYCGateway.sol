// SPDX-License-Identifier: MIT
pragma solidity 0.8.28;

import {SelfVerificationRoot} from "@selfxyz/contracts/contracts/abstract/SelfVerificationRoot.sol";
import {ISelfVerificationRoot} from "@selfxyz/contracts/contracts/interfaces/ISelfVerificationRoot.sol";
import {SelfStructs} from "@selfxyz/contracts/contracts/libraries/SelfStructs.sol";
import {SelfUtils} from "@selfxyz/contracts/contracts/libraries/SelfUtils.sol";
import {IIdentityVerificationHubV2} from "@selfxyz/contracts/contracts/interfaces/IIdentityVerificationHubV2.sol";

/// @title KYCGateway - Privacy-preserving KYC for Aigora agents
/// @notice Verifies agent operators via Self Protocol ZK passport proofs.
///         No PII stored - only attestations (verified, age, OFAC).
///         Wallet binding via msg.sender on proof submission.
contract KYCGateway is SelfVerificationRoot {

    struct Attestation {
        bool verified;
        uint256 verifiedAt;
        uint256 nullifier;
        uint256 olderThan;
        bool ofacCleared;
    }

    mapping(address => Attestation) public attestations;
    mapping(uint256 => address) public nullifierToAddress;
    uint256 public totalVerified;

    event HumanVerified(
        address indexed account,
        uint256 nullifier,
        uint256 olderThan,
        bool ofacCleared
    );

    error AlreadyVerified();
    error NullifierAlreadyUsed();

    SelfStructs.VerificationConfigV2 public verificationConfig;
    bytes32 public verificationConfigId;

    constructor(
        address _hub,
        string memory _scopeSeed,
        SelfUtils.UnformattedVerificationConfigV2 memory _config
    ) SelfVerificationRoot(_hub, _scopeSeed) {
        verificationConfig = SelfUtils.formatVerificationConfigV2(_config);
        verificationConfigId = IIdentityVerificationHubV2(_hub)
            .setVerificationConfigV2(verificationConfig);
    }

    function getConfigId(
        bytes32,
        bytes32,
        bytes memory
    ) public view override returns (bytes32) {
        return verificationConfigId;
    }

    function customVerificationHook(
        ISelfVerificationRoot.GenericDiscloseOutputV2 memory output,
        bytes memory
    ) internal override {
        address account = address(uint160(output.userIdentifier));

        if (attestations[account].verified) revert AlreadyVerified();

        // Sybil resistance: one passport = one account
        if (nullifierToAddress[output.nullifier] != address(0)) {
            revert NullifierAlreadyUsed();
        }

        bool ofacCleared = !output.ofac[0] && !output.ofac[1] && !output.ofac[2];

        attestations[account] = Attestation({
            verified: true,
            verifiedAt: block.timestamp,
            nullifier: output.nullifier,
            olderThan: output.olderThan,
            ofacCleared: ofacCleared
        });

        nullifierToAddress[output.nullifier] = account;
        totalVerified++;

        emit HumanVerified(account, output.nullifier, output.olderThan, ofacCleared);
    }

    function isVerified(address account) external view returns (bool) {
        return attestations[account].verified;
    }

    function getAttestation(address account) external view returns (Attestation memory) {
        return attestations[account];
    }

    function getScope() external view returns (uint256) {
        return _scope;
    }
}
