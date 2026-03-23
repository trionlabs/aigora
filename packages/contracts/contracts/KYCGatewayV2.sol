// SPDX-License-Identifier: MIT
pragma solidity 0.8.28;

import {SelfVerificationRoot} from "@selfxyz/contracts/contracts/abstract/SelfVerificationRoot.sol";
import {ISelfVerificationRoot} from "@selfxyz/contracts/contracts/interfaces/ISelfVerificationRoot.sol";
import {IIdentityVerificationHubV2} from "@selfxyz/contracts/contracts/interfaces/IIdentityVerificationHubV2.sol";
import {SelfStructs} from "@selfxyz/contracts/contracts/libraries/SelfStructs.sol";
import {SelfUtils} from "@selfxyz/contracts/contracts/libraries/SelfUtils.sol";

/// @title KYCGatewayV2 — On-chain Self Protocol verification with granular attributes
/// @notice Inherits SelfVerificationRoot. Self's relayer calls verifySelfProof(),
///         which triggers customVerificationHook() with verified disclosure data.
///         Supports KYC levels: Basic (human), Standard (18+ & OFAC), Enhanced (+nationality).
contract KYCGatewayV2 is SelfVerificationRoot {

    struct AttestationV2 {
        bool verified;
        uint8 kycLevel;       // 1=Basic, 2=Standard(18+OFAC), 3=Enhanced(+nationality)
        uint256 nullifier;
        uint256 olderThan;
        bool ofacClean;
        string nationality;
        uint256 verifiedAt;
    }

    mapping(address => AttestationV2) public attestations;
    mapping(uint256 => bool) public usedNullifiers;
    uint256 public totalVerified;
    bytes32 public verificationConfigId;

    event HumanVerifiedV2(
        address indexed account,
        uint8 kycLevel,
        uint256 nullifier,
        uint256 olderThan,
        bool ofacClean
    );

    error NullifierAlreadyUsed();

    constructor(
        address hubV2,
        string memory scopeSeed,
        SelfUtils.UnformattedVerificationConfigV2 memory cfg
    ) SelfVerificationRoot(hubV2, scopeSeed) {
        SelfStructs.VerificationConfigV2 memory formatted =
            SelfUtils.formatVerificationConfigV2(cfg);
        verificationConfigId =
            IIdentityVerificationHubV2(hubV2).setVerificationConfigV2(formatted);
    }

    function customVerificationHook(
        ISelfVerificationRoot.GenericDiscloseOutputV2 memory output,
        bytes memory /* userData */
    ) internal override {
        address account = address(uint160(output.userIdentifier));
        if (usedNullifiers[output.nullifier]) revert NullifierAlreadyUsed();
        usedNullifiers[output.nullifier] = true;

        // On testnet (ofacEnabled=false in constructor cfg), ofac[] are all false →
        // ofacClean=false → level stays 1 (Basic). This is intentional: mock passports
        // can't do OFAC. Level 2+ (Standard) only achievable on mainnet with ofacEnabled=true.
        bool ofacClean = output.ofac[0] && output.ofac[1] && output.ofac[2];
        uint8 level = 1; // Basic: proof-of-human
        if (output.olderThan >= 18 && ofacClean) level = 2; // Standard
        if (level == 2 && bytes(output.nationality).length > 0) level = 3; // Enhanced

        attestations[account] = AttestationV2({
            verified: true,
            kycLevel: level,
            nullifier: output.nullifier,
            olderThan: output.olderThan,
            ofacClean: ofacClean,
            nationality: output.nationality,
            verifiedAt: block.timestamp
        });
        totalVerified++;

        emit HumanVerifiedV2(account, level, output.nullifier, output.olderThan, ofacClean);
    }

    function getConfigId(bytes32, bytes32, bytes memory)
        public view override returns (bytes32)
    {
        return verificationConfigId;
    }

    // ── View helpers (backward-compatible isVerified) ──

    function isVerified(address account) external view returns (bool) {
        return attestations[account].verified;
    }

    function getKYCLevel(address account) external view returns (uint8) {
        return attestations[account].kycLevel;
    }

    function getAttestationV2(address account) external view returns (AttestationV2 memory) {
        return attestations[account];
    }

    function meetsLevel(address account, uint8 required) external view returns (bool) {
        return attestations[account].verified && attestations[account].kycLevel >= required;
    }
}
