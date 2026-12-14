import { expect } from "chai";
import { network } from "hardhat";

const { ethers, networkHelpers } = await network.create();

const ONE_ETH = ethers.parseEther("1");
const HALF_ETH = ethers.parseEther("0.5");
const QUARTER_ETH = ethers.parseEther("0.25");

describe("SimpleVault", function () {
  async function deployVaultFixture() {
    const [alice, bob, charlie] = await ethers.getSigners();
    const vault = await ethers.deployContract("SimpleVault");
    await vault.waitForDeployment();

    return { vault, alice, bob, charlie };
  }

  describe("Deployment", function () {
    it("starts with an empty vault and zero balances", async function () {
      const { vault, alice } = await networkHelpers.loadFixture(
        deployVaultFixture,
      );

      expect(await vault.totalDeposits()).to.equal(0n);
      expect(await vault.deposits(alice.address)).to.equal(0n);
      expect(await ethers.provider.getBalance(await vault.getAddress())).to.equal(
        0n,
      );
    });
  });

  describe("Deposits", function () {
    it("accepts ETH and updates account and vault balances", async function () {
      const { vault, alice } = await networkHelpers.loadFixture(
        deployVaultFixture,
      );

      await expect(vault.connect(alice).deposit({ value: ONE_ETH }))
        .to.emit(vault, "Deposit")
        .withArgs(alice.address, ONE_ETH, ONE_ETH, ONE_ETH);

      expect(await vault.deposits(alice.address)).to.equal(ONE_ETH);
      expect(await vault.balanceOf(alice.address)).to.equal(ONE_ETH);
      expect(await vault.totalDeposits()).to.equal(ONE_ETH);
      expect(await ethers.provider.getBalance(await vault.getAddress())).to.equal(
        ONE_ETH,
      );
    });

    it("accumulates deposits from multiple accounts", async function () {
      const { vault, alice, bob, charlie } = await networkHelpers.loadFixture(
        deployVaultFixture,
      );

      await vault.connect(alice).deposit({ value: ONE_ETH });
      await vault.connect(bob).deposit({ value: HALF_ETH });
      await vault.connect(charlie).deposit({ value: QUARTER_ETH });

      expect(await vault.deposits(alice.address)).to.equal(ONE_ETH);
      expect(await vault.deposits(bob.address)).to.equal(HALF_ETH);
      expect(await vault.deposits(charlie.address)).to.equal(QUARTER_ETH);
      expect(await vault.totalDeposits()).to.equal(
        ONE_ETH + HALF_ETH + QUARTER_ETH,
      );
      expect(await ethers.provider.getBalance(await vault.getAddress())).to.equal(
        ONE_ETH + HALF_ETH + QUARTER_ETH,
      );
    });

    it("accumulates repeated deposits from one account", async function () {
      const { vault, alice } = await networkHelpers.loadFixture(
        deployVaultFixture,
      );

      await vault.connect(alice).deposit({ value: HALF_ETH });
      await vault.connect(alice).deposit({ value: QUARTER_ETH });

      expect(await vault.deposits(alice.address)).to.equal(
        HALF_ETH + QUARTER_ETH,
      );
      expect(await vault.totalDeposits()).to.equal(HALF_ETH + QUARTER_ETH);
    });

    it("rejects a zero-value deposit without changing state", async function () {
      const { vault, alice } = await networkHelpers.loadFixture(
        deployVaultFixture,
      );

      await expect(
        vault.connect(alice).deposit({ value: 0n }),
      ).to.be.revertedWith("SimpleVault: deposit must be greater than zero");

      expect(await vault.deposits(alice.address)).to.equal(0n);
      expect(await vault.totalDeposits()).to.equal(0n);
    });

    it("rejects plain ETH transfers sent outside deposit()", async function () {
      const { vault, alice } = await networkHelpers.loadFixture(
        deployVaultFixture,
      );

      await expect(
        alice.sendTransaction({
          to: await vault.getAddress(),
          value: ONE_ETH,
          gasLimit: 100_000n,
        }),
      ).to.be.revertedWith("SimpleVault: use deposit()");

      expect(await vault.totalDeposits()).to.equal(0n);
    });
  });

  describe("Withdrawals", function () {
    it("withdraws ETH and updates balances", async function () {
      const { vault, alice } = await networkHelpers.loadFixture(
        deployVaultFixture,
      );

      await vault.connect(alice).deposit({ value: ONE_ETH });

      await expect(vault.connect(alice).withdraw(QUARTER_ETH))
        .to.emit(vault, "Withdrawal")
        .withArgs(alice.address, QUARTER_ETH, ONE_ETH - QUARTER_ETH, ONE_ETH - QUARTER_ETH);

      expect(await vault.deposits(alice.address)).to.equal(
        ONE_ETH - QUARTER_ETH,
      );
      expect(await vault.totalDeposits()).to.equal(ONE_ETH - QUARTER_ETH);
      expect(await ethers.provider.getBalance(await vault.getAddress())).to.equal(
        ONE_ETH - QUARTER_ETH,
      );
    });

    it("transfers withdrawn ETH to the caller's wallet", async function () {
      const { vault, alice } = await networkHelpers.loadFixture(
        deployVaultFixture,
      );

      await vault.connect(alice).deposit({ value: ONE_ETH });
      const balanceBefore = await ethers.provider.getBalance(alice.address);
      const tx = await vault.connect(alice).withdraw(QUARTER_ETH);
      const receipt = await tx.wait();
      const balanceAfter = await ethers.provider.getBalance(alice.address);

      const fee = receipt!.gasUsed * receipt!.gasPrice;
      expect(balanceAfter - balanceBefore).to.equal(QUARTER_ETH - fee);
    });

    it("allows a full withdrawal of the caller's own balance", async function () {
      const { vault, alice } = await networkHelpers.loadFixture(
        deployVaultFixture,
      );

      await vault.connect(alice).deposit({ value: ONE_ETH });
      await vault.connect(alice).withdraw(ONE_ETH);

      expect(await vault.deposits(alice.address)).to.equal(0n);
      expect(await vault.totalDeposits()).to.equal(0n);
    });

    it("rejects a zero-value withdrawal", async function () {
      const { vault, alice } = await networkHelpers.loadFixture(
        deployVaultFixture,
      );

      await vault.connect(alice).deposit({ value: ONE_ETH });

      await expect(
        vault.connect(alice).withdraw(0n),
      ).to.be.revertedWith("SimpleVault: withdrawal must be greater than zero");

      expect(await vault.deposits(alice.address)).to.equal(ONE_ETH);
      expect(await vault.totalDeposits()).to.equal(ONE_ETH);
    });

    it("rejects a withdrawal greater than the caller's balance", async function () {
      const { vault, alice } = await networkHelpers.loadFixture(
        deployVaultFixture,
      );

      await vault.connect(alice).deposit({ value: HALF_ETH });

      await expect(
        vault.connect(alice).withdraw(HALF_ETH + 1n),
      ).to.be.revertedWith("SimpleVault: insufficient deposited balance");

      expect(await vault.deposits(alice.address)).to.equal(HALF_ETH);
      expect(await vault.totalDeposits()).to.equal(HALF_ETH);
    });

    it("prevents an account from withdrawing another account's funds", async function () {
      const { vault, alice, bob } = await networkHelpers.loadFixture(
        deployVaultFixture,
      );

      await vault.connect(alice).deposit({ value: ONE_ETH });
      await vault.connect(bob).deposit({ value: QUARTER_ETH });

      await expect(
        vault.connect(bob).withdraw(ONE_ETH),
      ).to.be.revertedWith("SimpleVault: insufficient deposited balance");

      expect(await vault.deposits(alice.address)).to.equal(ONE_ETH);
      expect(await vault.deposits(bob.address)).to.equal(QUARTER_ETH);
      expect(await vault.totalDeposits()).to.equal(ONE_ETH + QUARTER_ETH);
    });

    it("keeps deposits and total in sync after interleaved operations", async function () {
      const { vault, alice, bob } = await networkHelpers.loadFixture(
        deployVaultFixture,
      );

      await vault.connect(alice).deposit({ value: ONE_ETH });
      await vault.connect(bob).deposit({ value: HALF_ETH });
      await vault.connect(alice).withdraw(QUARTER_ETH);
      await vault.connect(bob).withdraw(HALF_ETH);

      expect(await vault.deposits(alice.address)).to.equal(ONE_ETH - QUARTER_ETH);
      expect(await vault.deposits(bob.address)).to.equal(0n);
      expect(await vault.totalDeposits()).to.equal(ONE_ETH - QUARTER_ETH);
      expect(await ethers.provider.getBalance(await vault.getAddress())).to.equal(
        ONE_ETH - QUARTER_ETH,
      );
    });
  });

  describe("Reentrancy protection", function () {
    it("blocks a reentrant withdraw call", async function () {
      const { vault } = await networkHelpers.loadFixture(deployVaultFixture);

      const attacker = await ethers.deployContract("ReentrantAttacker", [
        await vault.getAddress(),
      ]);
      await attacker.waitForDeployment();

      await attacker.attack({ value: ONE_ETH });

      expect(await attacker.reentryBlocked()).to.equal(true);
      expect(await vault.totalDeposits()).to.equal(0n);
      expect(await ethers.provider.getBalance(await vault.getAddress())).to.equal(
        0n,
      );
      expect(await ethers.provider.getBalance(await attacker.getAddress())).to.equal(
        ONE_ETH,
      );
    });
  });
});
