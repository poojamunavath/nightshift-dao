const { expect } = require("chai");
const { ethers } = require("hardhat");
const { mine } = require("@nomicfoundation/hardhat-network-helpers");

const E = (n) => ethers.parseEther(String(n));

async function setup() {
  const [dao, a, b, c, worker] = await ethers.getSigners();
  const token = await ethers.deployContract("ShiftToken", [dao.address]);
  const gov = await ethers.deployContract("NightShiftGovernor", [await token.getAddress()]);
  const treasury = await ethers.deployContract("Treasury", [await gov.getAddress()]);

  for (const [s, amt] of [[a, 400], [b, 300], [c, 100]]) {
    await token.mint(s.address, E(amt));
    await token.connect(s).delegate(s.address); // activates voting power
  }
  await dao.sendTransaction({ to: await treasury.getAddress(), value: E(5) });

  const targets = [await treasury.getAddress()];
  const calldatas = [treasury.interface.encodeFunctionData("pay", [worker.address, E(1), "Night canteen"])];
  const desc = "Fund the night canteen";
  const hash = ethers.id(desc);

  await gov.connect(a).propose(targets, [0], calldatas, desc);
  const id = await gov.hashProposal(targets, [0], calldatas, hash);
  await mine(2); // voting delay passes
  return { gov, treasury, a, b, c, worker, targets, calldatas, hash, id };
}

describe("NightShift DAO", () => {
  it("pays from the treasury after a successful vote", async () => {
    const { gov, treasury, a, b, worker, targets, calldatas, hash, id } = await setup();
    await gov.connect(a).castVote(id, 1); // For
    await gov.connect(b).castVote(id, 1);
    await mine(21); // voting period ends
    expect(await gov.state(id)).to.equal(4n); // Succeeded
    await expect(gov.execute(targets, [0], calldatas, hash)).to.changeEtherBalance(worker, E(1));
    expect(await ethers.provider.getBalance(await treasury.getAddress())).to.equal(E(4));
  });

  it("does not pay when the vote is lost", async () => {
    const { gov, a, b, targets, calldatas, hash, id } = await setup();
    await gov.connect(a).castVote(id, 0); // Against (400)
    await gov.connect(b).castVote(id, 1); // For (300)
    await mine(21);
    expect(await gov.state(id)).to.equal(3n); // Defeated
    await expect(gov.execute(targets, [0], calldatas, hash)).to.be.revertedWithCustomError(
      gov,
      "GovernorUnexpectedProposalState"
    );
  });

  it("blocks direct payments that skip the vote", async () => {
    const { treasury, a, worker } = await setup();
    await expect(treasury.connect(a).pay(worker.address, E(1), "sneaky")).to.be.revertedWithCustomError(
      treasury,
      "OwnableUnauthorizedAccount"
    );
  });
});