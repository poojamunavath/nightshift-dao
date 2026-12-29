# NightShift DAO

A DAO for night-shift communities, built with Solidity, OpenZeppelin Governor and Hardhat.
Members hold SHIFT tokens, propose treasury spending, vote, and the winning proposal executes on-chain.

## How it works
1. Members receive SHIFT tokens and delegate them to themselves to activate voting power
2. A member creates a proposal to pay money from the Treasury
3. Members vote For, Against or Abstain; 4% quorum is required
4. If the vote passes, anyone can execute it and the Treasury pays out
5. The Treasury only accepts instructions from the Governor, so no payment can skip a vote

## Contracts
- ShiftToken: ERC20Votes governance token
- NightShiftGovernor: proposals, voting, quorum
- Treasury: holds ETH, controlled by the Governor

## Run
npm install
npx hardhat test

Tests: 3 passing