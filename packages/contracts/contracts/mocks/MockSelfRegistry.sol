// SPDX-License-Identifier: MIT
pragma solidity 0.8.28;

contract MockSelfRegistry {
    mapping(uint256 => address) public owners;
    mapping(uint256 => bool) public humanProofs;
    mapping(uint256 => bool) public freshProofs;

    function setOwner(uint256 agentId, address owner) external {
        owners[agentId] = owner;
    }
    function setHumanProof(uint256 agentId, bool has) external {
        humanProofs[agentId] = has;
    }
    function setProofFresh(uint256 agentId, bool fresh) external {
        freshProofs[agentId] = fresh;
    }
    function ownerOf(uint256 agentId) external view returns (address) {
        return owners[agentId];
    }
    function hasHumanProof(uint256 agentId) external view returns (bool) {
        return humanProofs[agentId];
    }
    function isProofFresh(uint256 agentId) external view returns (bool) {
        return freshProofs[agentId];
    }
}
