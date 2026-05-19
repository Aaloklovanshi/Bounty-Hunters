import { expect } from "chai";
import pkg from "hardhat";
const { ethers } = pkg;

describe("SimpleSwap Fixes", function () {
  let swap, tokenA, tokenB, owner, user;
  const INITIAL_SUPPLY = ethers.parseEther("1000");
  const FEE = 30; // 0.3%

  beforeEach(async function () {
    [owner, user] = await ethers.getSigners();

    const Token = await ethers.getContractFactory("GovernanceToken");
    tokenA = await Token.deploy(INITIAL_SUPPLY);
    await tokenA.waitForDeployment();
    
    tokenB = await Token.deploy(INITIAL_SUPPLY);
    await tokenB.waitForDeployment();

    const Swap = await ethers.getContractFactory("SimpleSwap");
    swap = await Swap.deploy(await tokenA.getAddress(), await tokenB.getAddress(), FEE);
    await swap.waitForDeployment();

    // Add liquidity
    await tokenA.approve(await swap.getAddress(), ethers.parseEther("100"));
    await tokenB.approve(await swap.getAddress(), ethers.parseEther("100"));
    await swap.addLiquidity(ethers.parseEther("100"), ethers.parseEther("100"));
  });

  it("Should enforce deadline", async function () {
    const amountIn = ethers.parseEther("1");
    const deadline = (await ethers.provider.getBlock("latest")).timestamp - 1; // Expired
    
    await tokenA.approve(await swap.getAddress(), amountIn);
    await expect(
      swap.swap(await tokenA.getAddress(), amountIn, 0, deadline)
    ).to.be.revertedWith("Transaction expired");
  });

  it("Should enforce slippage protection", async function () {
    const amountIn = ethers.parseEther("1");
    const expectedOut = await swap.getAmountOut(await tokenA.getAddress(), amountIn);
    const minAmountOut = expectedOut + 1n; // Expect more than possible
    const deadline = (await ethers.provider.getBlock("latest")).timestamp + 1000;

    await tokenA.approve(await swap.getAddress(), amountIn);
    await expect(
      swap.swap(await tokenA.getAddress(), amountIn, minAmountOut, deadline)
    ).to.be.revertedWith("Insufficient output amount");
  });

  it("Should charge minimum fee of 1 unit", async function () {
    const smallAmountIn = 100n; // Very small amount where fee (0.3%) would be 0
    const deadline = (await ethers.provider.getBlock("latest")).timestamp + 1000;

    await tokenA.transfer(user.address, smallAmountIn);
    await tokenA.connect(user).approve(await swap.getAddress(), smallAmountIn);
    
    const balanceBefore = await tokenA.balanceOf(await swap.getAddress());
    await swap.connect(user).swap(await tokenA.getAddress(), smallAmountIn, 0, deadline);
    const balanceAfter = await tokenA.balanceOf(await swap.getAddress());
    
    expect(balanceAfter - balanceBefore).to.equal(smallAmountIn);
    // getAmountOut should also reflect the min fee
    const out = await swap.getAmountOut(await tokenA.getAddress(), smallAmountIn);
    expect(out).to.be.lessThan(smallAmountIn); // Fee was applied
  });
});
