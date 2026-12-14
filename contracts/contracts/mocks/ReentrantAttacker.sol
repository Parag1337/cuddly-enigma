// SPDX-License-Identifier: MIT
pragma solidity 0.8.39;

interface ISimpleVault {
    function deposit() external payable;

    function withdraw(uint256 amount) external;
}

/// @dev Test-only contract used to prove SimpleVault's reentrancy guard.
contract ReentrantAttacker {
    ISimpleVault public immutable vault;
    uint256 public attackAmount;
    bool public attacking;
    bool public reentryBlocked;

    constructor(address vaultAddress) {
        vault = ISimpleVault(vaultAddress);
    }

    function attack() external payable {
        require(msg.value > 0, "Attacker: need ETH");
        attackAmount = msg.value;
        vault.deposit{value: msg.value}();

        attacking = true;
        vault.withdraw(msg.value);
    }

    receive() external payable {
        if (attacking) {
            attacking = false;
            try vault.withdraw(attackAmount) {
                reentryBlocked = false;
            } catch {
                reentryBlocked = true;
            }
        }
    }
}
