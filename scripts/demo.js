const { ethers } = require("hardhat");
const { mine } = require("@nomicfoundation/hardhat-network-helpers");

const E = (n) => ethers.parseEther(String(n));
const fmt = (v) => ethers.formatEther(v);
const STATES = ["Pending", "Active", "Canceled", "Defeated", "Succeeded", "Queued", "Expired", "Executed"];

async function main() {
  const [dao, alice, bob, carol, canteen] = await ethers.getSigners();

  console.log("\n=== 1. Deploying NightShift DAO ===");
  const token = await ethers.deployContract("ShiftToken", [dao.address]);
  const gov = await ethers.deployContract("NightShiftGovernor", [await token.getAddress()]);
  const treasury = await ethers.deployContract("Treasury", [await gov.getAddress()]);
  console.log("SHIFT token :", await token.getAddress());
  console.log("Governor    :", await gov.getAddress());
  console.log("Treasury    :", await treasury.getAddress());

  console.log("\n=== 2. Members join (tokens + delegate to activate voting power) ===");
  for (const [s, name, amt] of [[alice, "Alice", 400], [bob, "Bob", 300], [carol, "Carol", 100]]) {
    await token.mint(s.address, E(amt));
    await token.connect(s).delegate(s.address);
    console.log(`${name} holds ${amt} SHIFT`);
  }

  console.log("\n=== 3. Treasury gets funded ===");
  await dao.sendTransaction({ to: await treasury.getAddress(), value: E(5) });
  const treasuryBal = async () => fmt(await ethers.provider.getBalance(await treasury.getAddress()));
  console.log("Treasury balance:", await treasuryBal(), "ETH");

  console.log("\n=== 4. Alice proposes: pay 1 ETH to the night canteen ===");
  const targets = [await treasury.getAddress()];
  const calldatas = [treasury.interface.encodeFunctionData("pay", [canteen.address, E(1), "Night canteen"])];
  const desc = "Fund the night canteen";
  await gov.connect(alice).propose(targets, [0], calldatas, desc);
  const id = await gov.hashProposal(targets, [0], calldatas, ethers.id(desc));
  const state = async () => STATES[Number(await gov.state(id))];
  console.log("Proposal state:", await state());

  await mine(2);
  console.log("After the voting delay:", await state());

  console.log("\n=== 5. Voting (0 = Against, 1 = For, 2 = Abstain) ===");
  await gov.connect(alice).castVote(id, 1);
  console.log("Alice votes FOR");
  await gov.connect(bob).castVote(id, 1);
  console.log("Bob votes FOR");
  await gov.connect(carol).castVote(id, 0);
  console.log("Carol votes AGAINST");
  const v = await gov.proposalVotes(id);
  console.log(`Tally -> For: ${fmt(v.forVotes)}  Against: ${fmt(v.againstVotes)}  Abstain: ${fmt(v.abstainVotes)}`);

  await mine(21);
  console.log("\nAfter the voting period:", await state());

  console.log("\n=== 6. Execute the proposal ===");
  const before = fmt(await ethers.provider.getBalance(canteen.address));
  await gov.execute(targets, [0], calldatas, ethers.id(desc));
  const after = fmt(await ethers.provider.getBalance(canteen.address));
  console.log("Proposal state:", await state());
  console.log("Canteen wallet:", before, "->", after, "ETH");
  console.log("Treasury balance:", await treasuryBal(), "ETH");
}

main().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});