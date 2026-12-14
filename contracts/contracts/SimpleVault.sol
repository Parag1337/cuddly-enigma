// SPDX-License-Identifier: MIT
pragma solidity 0.8.39;

/**
 * @title SimpleVault
 * @notice An educational ETH vault for EtherSim, a local Ethereum laboratory.
 * @dev Implements Checks-Effects-Interactions and a minimal reentrancy guard.
 *      This contract is intentionally small so every line can be explained.
 */
contract SimpleVault {
    /// @notice ETH deposited by each account, denominated in wei.
    mapping(address => uint256) public deposits;

    /// @notice Sum of every account's deposited balance.
    uint256 public totalDeposits;

    /// @dev 1 = unlocked, 2 = locked. Starts unlocked.
    uint256 private _lockStatus = 1;

    /// @notice Emitted after a successful deposit.
    /// @param account The depositor (msg.sender).
    /// @param amount The ETH amount deposited, in wei.
    /// @param accountBalance The depositor's balance after the deposit.
    /// @param vaultBalance The vault's total deposits after the deposit.
    event Deposit(
        address indexed account,
        uint256 amount,
        uint256 accountBalance,
        uint256 vaultBalance
    );

    /// @notice Emitted after a successful withdrawal.
    /// @param account The withdrawer (msg.sender).
    /// @param amount The ETH amount withdrawn, in wei.
    /// @param accountBalance The withdrawer's balance after the withdrawal.
    /// @param vaultBalance The vault's total deposits after the withdrawal.
    event Withdrawal(
        address indexed account,
        uint256 amount,
        uint256 accountBalance,
        uint256 vaultBalance
    );

    /// @dev Prevents a contract from calling withdraw() again while it is executing.
    modifier nonReentrant() {
        require(_lockStatus == 1, "SimpleVault: reentrant call");
        _lockStatus = 2;
        _;
        _lockStatus = 1;
    }

    /**
     * @notice Deposit ETH into the caller's vault balance.
     * @dev msg.value is the ETH attached to the call. It must be greater than zero.
     */
    function deposit() external payable {
        require(msg.value > 0, "SimpleVault: deposit must be greater than zero");

        // Effects: update accounting before any external interaction.
        deposits[msg.sender] += msg.value;
        totalDeposits += msg.value;

        emit Deposit(
            msg.sender,
            msg.value,
            deposits[msg.sender],
            totalDeposits
        );
    }

    /**
     * @notice Withdraw ETH from the caller's own vault balance.
     * @param amount The amount to withdraw, in wei.
     * @dev Follows Checks-Effects-Interactions and is protected against reentrancy.
     */
    function withdraw(uint256 amount) external nonReentrant {
        require(amount > 0, "SimpleVault: withdrawal must be greater than zero");

        // Checks: a caller can only withdraw their own deposits.
        uint256 accountBalance = deposits[msg.sender];
        require(
            amount <= accountBalance,
            "SimpleVault: insufficient deposited balance"
        );

        // Effects: commit accounting before sending ETH.
        deposits[msg.sender] = accountBalance - amount;
        totalDeposits -= amount;

        emit Withdrawal(msg.sender, amount, deposits[msg.sender], totalDeposits);

        // Interaction: send ETH last.
        (bool success, ) = payable(msg.sender).call{value: amount}("");
        require(success, "SimpleVault: ETH transfer failed");
    }

    /// @notice Read the deposited balance for any account.
    function balanceOf(address account) external view returns (uint256) {
        return deposits[account];
    }

    /// @dev Reject plain ETH transfers so every deposit goes through deposit().
    receive() external payable {
        revert("SimpleVault: use deposit()");
    }
}
