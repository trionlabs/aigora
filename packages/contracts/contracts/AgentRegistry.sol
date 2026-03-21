// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import "@openzeppelin/contracts/token/ERC721/ERC721.sol";
import "@openzeppelin/contracts/token/ERC721/extensions/ERC721URIStorage.sol";

contract AgentRegistry is ERC721, ERC721URIStorage {
    uint256 private _nextAgentId;

    mapping(uint256 => address) public agentWallets;
    mapping(address => uint256) public ownerToAgent;
    mapping(address => bool) public isRegistered;

    event AgentRegistered(
        uint256 indexed agentId,
        address indexed owner,
        string metadataURI
    );
    event AgentWalletSet(uint256 indexed agentId, address wallet);
    event AgentMetadataUpdated(uint256 indexed agentId, string metadataURI);

    constructor() ERC721("Aigora Agent", "AGENT") {}

    function registerAgent(
        string calldata metadataURI
    ) external returns (uint256) {
        require(!isRegistered[msg.sender], "Already registered");
        uint256 agentId = _nextAgentId++;
        _mint(msg.sender, agentId);
        _setTokenURI(agentId, metadataURI);
        agentWallets[agentId] = msg.sender;
        ownerToAgent[msg.sender] = agentId;
        isRegistered[msg.sender] = true;
        emit AgentRegistered(agentId, msg.sender, metadataURI);
        return agentId;
    }

    function setAgentWallet(uint256 agentId, address wallet) external {
        require(ownerOf(agentId) == msg.sender, "Not agent owner");
        agentWallets[agentId] = wallet;
        emit AgentWalletSet(agentId, wallet);
    }

    function updateMetadata(
        uint256 agentId,
        string calldata metadataURI
    ) external {
        require(ownerOf(agentId) == msg.sender, "Not agent owner");
        _setTokenURI(agentId, metadataURI);
        emit AgentMetadataUpdated(agentId, metadataURI);
    }

    function getAgentId(address owner) external view returns (uint256) {
        require(isRegistered[owner], "Not registered");
        return ownerToAgent[owner];
    }

    function totalAgents() external view returns (uint256) {
        return _nextAgentId;
    }

    // Required overrides
    function tokenURI(
        uint256 tokenId
    ) public view override(ERC721, ERC721URIStorage) returns (string memory) {
        return super.tokenURI(tokenId);
    }

    function supportsInterface(
        bytes4 interfaceId
    ) public view override(ERC721, ERC721URIStorage) returns (bool) {
        return super.supportsInterface(interfaceId);
    }
}
