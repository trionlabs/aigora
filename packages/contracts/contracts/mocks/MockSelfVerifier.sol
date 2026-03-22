// SPDX-License-Identifier: MIT
pragma solidity ^0.8.27;

import "../interfaces/ISelfVerifier.sol";

/// @title MockSelfVerifier - Admin-settable verification for testing
contract MockSelfVerifier is ISelfVerifier {
    mapping(address => bool) private _verified;
    mapping(address => bytes32) private _attestationHashes;
    address public admin;

    constructor() {
        admin = msg.sender;
    }

    function setVerified(address human, bool status) external {
        require(msg.sender == admin, "Only admin");
        _verified[human] = status;
        if (status) {
            _attestationHashes[human] = keccak256(abi.encodePacked(human, block.timestamp));
        }
    }

    function isVerified(address human) external view override returns (bool) {
        return _verified[human];
    }

    function getAttestationHash(address human) external view override returns (bytes32) {
        return _attestationHashes[human];
    }
}
