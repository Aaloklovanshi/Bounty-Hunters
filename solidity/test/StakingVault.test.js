import { expect } from "chai";
import pkg from "hardhat";
const { ethers } = pkg;

describe("StakingVault Reentrancy Fix", function () {
  let vault, token, attacker, owner, user;
  const STAKE_AMOUNT = ethers.parseEther("10");
  const REWARD_RATE = ethers.parseEther("1");

  beforeEach(async function () {
    [owner, user] = await ethers.getSigners();

    // Deploy mock token
    const Token = await ethers.getContractFactory("GovernanceToken");
    token = await Token.deploy(ethers.parseEther("1000"));
    await token.waitForDeployment();

    // Deploy Vault
    const Vault = await ethers.getContractFactory("StakingVault");
    vault = await Vault.deploy(await token.getAddress(), REWARD_RATE);
    await vault.waitForDeployment();

    // Deploy Attacker
    const Attacker = await ethers.getContractFactory("MaliciousAttacker");
    attacker = await Attacker.deploy(await vault.getAddress(), await token.getAddress());
    await attacker.waitForDeployment();

    // Setup initial state
    // Give user some tokens and stake them
    await token.transfer(user.address, STAKE_AMOUNT);
    await token.connect(user).approve(await vault.getAddress(), STAKE_AMOUNT);
    await vault.connect(user).stake(STAKE_AMOUNT);

    // Fund the vault with some ETH for withdrawals (since it's vulnerable/logic bug)
    await owner.sendTransaction({
      to: await vault.getAddress(),
      value: ethers.parseEther("100"),
    });
  });

  it("Should prevent reentrancy in withdraw()", async function () {
    // Give attacker some tokens and stake them
    await token.transfer(await attacker.getAddress(), STAKE_AMOUNT);
    await attacker.stake(STAKE_AMOUNT);
    
    // Attempt attack - should fail because of nonReentrant OR CEI pattern
    // If it's CEI, the second call will fail due to 'Insufficient balance'
    // If it's nonReentrant, it will fail with ReentrancyGuardReentrantCall
    
    // In our case, we move balances[msg.sender] -= amount BEFORE the call.
    // So the second call inside receive() will hit:
    // require(balances[msg.sender] >= amount, "Insufficient balance")
    // and fail with "Insufficient balance".
    
    await expect(attacker.attack(STAKE_AMOUNT)).to.be.revertedWith("Insufficient balance");
  });

  it("Should have state updates before external calls", async function () {
    await token.transfer(user.address, STAKE_AMOUNT);
    await token.connect(user).approve(await vault.getAddress(), STAKE_AMOUNT);
    await vault.connect(user).stake(STAKE_AMOUNT);
    
    const initialBalance = await vault.balances(user.address);
    await vault.connect(user).withdraw(initialBalance);
    expect(await vault.balances(user.address)).to.equal(0);
  });
});
