// SPDX-License-Identifier: MIT
pragma solidity ^0.8.27;

/// @title ISelfVerifier - Pluggable Self Protocol verification interface
/// @notice Abstracts identity verification so HumanRegistry can work with
///         real Self Protocol or a mock for testing
interface ISelfVerifier {
    function isVerified(address human) external view returns (bool);
    function getAttestationHash(address human) external view returns (bytes32);
}
