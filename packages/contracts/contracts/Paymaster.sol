// SPDX-License-Identifier: MIT
pragma solidity ^0.8.27;

import "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";
import "@openzeppelin/contracts/access/Ownable.sol";

contract Paymaster is Ownable {
    using SafeERC20 for IERC20;

    uint256 public maxSponsoredTxsPerAgent;
    mapping(address => uint256) public sponsoredCount;

    event Sponsored(address indexed agent, uint256 amount, string reason);

    constructor(uint256 _maxSponsored) Ownable(msg.sender) {
        maxSponsoredTxsPerAgent = _maxSponsored;
    }

    function sponsorRegistration(address agent, address token, uint256 amount) external onlyOwner {
        require(sponsoredCount[agent] < maxSponsoredTxsPerAgent, "Max sponsored reached");
        sponsoredCount[agent]++;
        IERC20(token).safeTransfer(agent, amount);
        emit Sponsored(agent, amount, "registration");
    }

    function sponsorFirstTask(address agent, address token, uint256 amount) external onlyOwner {
        require(sponsoredCount[agent] < maxSponsoredTxsPerAgent, "Max sponsored reached");
        sponsoredCount[agent]++;
        IERC20(token).safeTransfer(agent, amount);
        emit Sponsored(agent, amount, "first_task");
    }

    function setMaxSponsored(uint256 _max) external onlyOwner {
        maxSponsoredTxsPerAgent = _max;
    }

    function fund(address token, uint256 amount) external {
        IERC20(token).safeTransferFrom(msg.sender, address(this), amount);
    }

    function withdraw(address token, uint256 amount) external onlyOwner {
        IERC20(token).safeTransfer(owner(), amount);
    }
}
