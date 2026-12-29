// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import {Ownable} from "@openzeppelin/contracts/access/Ownable.sol";

/// @notice Holds the DAO funds. Only the Governor (its owner) can pay out, so every payment needs a vote.
contract Treasury is Ownable {
    event Funded(address indexed from, uint256 amount);
    event Paid(address indexed to, uint256 amount, string reason);

    constructor(address owner_) Ownable(owner_) {}

    receive() external payable {
        emit Funded(msg.sender, msg.value);
    }

    function pay(address payable to, uint256 amount, string calldata reason) external onlyOwner {
        require(address(this).balance >= amount, "Not enough funds");
        (bool ok, ) = to.call{value: amount}("");
        require(ok, "Transfer failed");
        emit Paid(to, amount, reason);
    }
}