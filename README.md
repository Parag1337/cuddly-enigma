# EtherSim

**A real Ethereum smart contract simulator and teaching lab.**
Solidity + Hardhat 3 + a local EVM chain + React. Every transaction hash, block,
gas value, event log and balance in the interface is read from a real local
chain — there are no mocked chain responses and no hardcoded transaction data.

EtherSim was built as an academic FinTech demonstration: deposit and withdraw
ETH through a small vault contract, follow the transaction through the EVM,
read the deployed Solidity, inspect the blocks and receipts, then reset the lab
for the next run.

---

## What is real vs. modeled

| Real | Modeled for teaching |
| --- | --- |
| Local Hardhat node, chain ID 31337 | The seven-stage execution pipeline is a narrative, not a literal EVM loop |
| Compiled `SimpleVault` bytecode and deployed address | Schematic diagrams in the Learning Center are labelled as diagrams |
| Signed transactions with the sender's private key | The UI animates before/after state values for readability |
| Mined blocks, parent hashes, gas, status, event logs | The "local simulation" label explains the controlled environment |
| Vault accounting, deposited balances and reverts | |
| `debug_traceTransaction` opcode data from the node | |

The private keys in the generated manifest are the standard, publicly known
Hardhat development keys. They control worthless test ETH on a private local
chain. **Never send real funds to these accounts and never reuse this setup on a
public network.**

---

## Feature map

- **Dashboard** — live network strip, vault deposits, transaction counts, gas
  consumed, reverted attempts, account positions and recent evidence.
- **Contract Simulator** — Alice, Bob or Charlie deposit/withdraw real ETH in
  signed browser transactions. Includes a revert lab for zero-value deposits and
  over-withdrawals, pending/confirmed/failed lifecycle, projected state and
  live validation.
- **Execution Visualizer** — a seven-stage pipeline driven by a transaction hash:
  signature, broadcast, block inclusion, EVM execution, contract checks,
  committed/rolled-back state and receipt. Pending, failed and successful paths
  all use real data. Includes the opcode histogram from
  `debug_traceTransaction`.
- **Solidity Explorer** — the exact deployed source with Shiki highlighting,
  function ranges, `require()` checks, events, storage variables and keccak event
  topics. Links a real transaction back to the function that produced it.
- **Blockchain Explorer** — real blocks and transactions, block search, hash
  search, address filtering, pagination, block slide-over with parent hashes and
  transaction slide-over with decoded calldata, logs, gas, signature and state.
- **Learning Center** — ten topics from blockchains to DeFi, interactive
  Keccak-256 and live gas-price examples, schematics and a five-question quiz.
- **Settings** — dark/light/system themes, reduced motion, network and deployment
  metadata, account key reveal, fresh deployment, snapshot reset, local-data
  clearing and the command reference.
- **Demo flow** — an in-app seven-step academic presentation checklist.

---

## Prerequisites

- Node.js **22.13 or newer** (Hardhat 3 requirement)
- npm 10+
- A browser
- No external RPC provider, wallet extension or faucet is needed

The dependencies are installed with npm workspaces from the repository root.

```bash
npm install
```

---

## Quick start

### One command

```bash
npm run dev
```

This script:

1. Reuses an existing JSON-RPC node at `http://127.0.0.1:8545`, or starts one
   and owns its process.
2. Deploys `SimpleVault` if the manifest contract is missing. It also captures a
   post-deployment snapshot.
3. Starts Vite at <http://localhost:5173>.
4. Stops only the processes it started when you press Ctrl+C.

### Manual workflow (recommended for a demo)

Use two terminals from the project root.

```bash
# Terminal 1
npm run chain
```

Wait for `Started HTTP and WebSocket JSON-RPC server at http://127.0.0.1:8545/`.
Then:

```bash
# Terminal 2
npm run deploy
npm run dev:frontend
```

`npm run deploy` compiles and deploys the contract, writes the real ABI,
bytecode, source, addresses, keys and snapshot ID to
`frontend/src/generated/deployment.json`, and prints the address and transaction
hash. The frontend reads that manifest on startup.

> If the Vite dev server is not already running, use `npm --workspace frontend
> run dev` instead of `npm run dev:frontend`, or simply use the one-command
> `npm run dev` above.

---

## Scripts

Run from the project root.

| Command | Description |
| --- | --- |
| `npm run dev` | Start/reuse the chain, deploy if needed and start Vite |
| `npm run chain` | Start the local Hardhat 3 node |
| `npm run deploy` | Deploy `SimpleVault`, capture a snapshot, regenerate the frontend manifest |
| `npm run test` | Run the contract test suite (Mocha + Chai + Hardhat matchers) |
| `npm run typecheck` | Strict TypeScript check of the frontend |
| `npm run build` | Typecheck and production-build the frontend |
| `npm run preview` | Preview the production frontend build |

Workspace commands:

```bash
npm --workspace contracts run compile
npm --workspace contracts run test:solidity
npm --workspace frontend run dev
```

---

## Academic demo workflow

A complete seven-step presentation can be run entirely from the UI. The **Demo
flow** button in the top bar opens the same checklist.

1. **Environment** — open the Dashboard. Point out chain ID 31337, the current
   block height and the contract address. All values are read live.
2. **Deposit as Alice** — Contract Simulator → select Alice → deposit `0.5` ETH.
   Show the signature/pending/confirmed lifecycle and the real transaction hash.
3. **Follow the pipeline** — open the transaction in the Execution Visualizer.
   Walk through signature fields, block hash, opcode counts, `require()` checks,
   event logs and the state diff.
4. **Prove failures revert** — use the Revert Lab. Run a zero-value deposit or an
   over-withdrawal. The transaction is mined with status 0, the sender pays gas
   and the contract state is unchanged.
5. **Read the contract** — Solidity Explorer → `deposit()` / `withdraw()`.
   Connect `msg.sender`, `msg.value`, `require`, `emit` and the reentrancy guard
   to what happened in the visualizer.
6. **Inspect the evidence** — Blockchain Explorer → open the block and the
   transaction. Show parent hashes, gas, status and decoded logs.
7. **Reset for the next run** — Settings → Reset to snapshot. The chain rewinds
   to the post-deployment snapshot, so the vault is empty again and the same
   story can be presented repeatably.

Talking point: after a reverted call, the transaction receipt status is 0, the
gas fee is still deducted from the sender's wallet, but the vault balance and
the deposited balance are exactly unchanged. That contrast is the core lesson.

---

## The contract

`contracts/contracts/SimpleVault.sol` is intentionally small and readable.

- `mapping(address => uint256) public deposits` — per-account deposited balance.
- `uint256 public totalDeposits` — sum of all deposits.
- `deposit()` — payable, rejects zero value, updates accounting, emits `Deposit`.
- `withdraw(uint256 amount)` — checks the caller's own balance, updates effects
  before the external ETH transfer, emits `Withdrawal`.
- `receive()` — deliberately reverts so plain transfers cannot bypass
  accounting.
- `nonReentrant` — `_lockStatus` is 1 when unlocked and 2 while a withdrawal
  executes.
- Follows **Checks-Effects-Interactions** in `withdraw()`:
  1. checks: amount nonzero, amount within the caller's balance;
  2. effects: reduce the caller's balance and `totalDeposits`;
  3. interaction: send ETH last with `call{value: amount}("")`.

`contracts/contracts/ReentrantAttacker.sol` exists only for the test suite and is
not part of the deployed frontend flow.

### Tests

```bash
npm run test
```

The suite covers deployment, deposits, withdrawals, zero values, insufficient
balances, plain-transfer rejection, event emissions, reentrancy and
unauthorized access (14 tests, including the test-only attacker contract).
Solidity-level tests can be run with `npm --workspace contracts run test:solidity`.

---

## How the frontend gets real data

- A single ethers `JsonRpcProvider` points at the local Hardhat RPC endpoint.
- `frontend/src/generated/deployment.json` is generated by the deploy script and
  contains the real ABI, bytecode and source plus the deployed address, tx hash,
  block, gas and snapshot ID.
- `LabContext` polls the node for chain ID, block height and gas price, verifies
  that bytecode exists at the configured address and calls `totalDeposits()` to
  confirm it behaves like `SimpleVault`.
- `services/chain.ts` reads blocks, transactions, receipts, logs, state at
  block tags and the opcode trace. `services/transactions.ts` signs deposits and
  withdrawals in the browser with a local Hardhat key and broadcasts them.
- A fixed gas limit (`300,000`) is supplied deliberately so intentionally
  reverting calls are still mined and consume gas instead of being blocked by
  gas estimation.
- The browser may redeploy from the manifest bytecode if the configured address
  is empty. Runtime overrides are stored in `localStorage`; a newer generated
  manifest wins after an external `npm run deploy`.

### Reset and restart behavior

- The deploy script calls `evm_snapshot` after deployment. **Reset to snapshot**
  uses `evm_revert` and takes a new snapshot, so the chain rewinds to an empty
  vault.
- Hardhat 3 local nodes do not support `hardhat_reset`. If the saved snapshot is
  no longer valid (for example after a node restart), EtherSim falls back to
  deploying a fresh vault from the manifest bytecode.
- Node state is in memory. Stopping the Hardhat node erases its blocks and
  snapshot. After a restart, run `npm run deploy` again, or open Settings and use
  **Deploy fresh vault** once the node is online.
- Clearing browser data in Settings removes local overrides and preferences only;
  it does not change chain state.

---

## Environment configuration

The default local setup needs no environment variables.

### Frontend

Vite variables live in `frontend/.env.local` (copy `frontend/.env.example`):

```bash
VITE_RPC_URL=http://127.0.0.1:8545
```

If omitted, the RPC URL from the generated manifest is used.

### Contracts / tooling

The deploy script and Hardhat `localhost` network accept:

```bash
ETHERSIM_RPC_URL=http://127.0.0.1:8545 npm run deploy
HARDHAT_MNEMONIC="test test ... junk" npm run deploy
```

The standard Hardhat mnemonic is the default. If you change it for deployment,
the running node must use the same mnemonic, otherwise the derived addresses
will not match the funded accounts on the node. The deploy script checks this
and fails with a clear error rather than producing mismatched keys.

The generated manifest includes the RPC URL that was active at deployment time.
Start and deploy against the same endpoint.

---

## Project structure

```text
FintechSimu/
├── contracts/                    Hardhat 3 workspace
│   ├── contracts/SimpleVault.sol
│   ├── contracts/ReentrantAttacker.sol   (tests only)
│   ├── scripts/deploy.ts        Real deployment + manifest + snapshot
│   ├── test/SimpleVault.test.ts
│   └── hardhat.config.ts
├── frontend/                     React + Vite + TypeScript workspace
│   ├── src/App.tsx               Providers and routes
│   ├── src/components/           UI primitives, layout, dashboard, explorer...
│   ├── src/context/              Lab, theme and toast providers
│   ├── src/hooks/useLabData.ts   Real chain read hooks
│   ├── src/pages/                Dashboard, Simulator, Visualizer, Solidity,
│   │                             Explorer, Learn, Settings, NotFound
│   ├── src/services/             Provider, chain reads, signed transactions,
│   │                             deployment and reset
│   ├── src/utils/                Formatting, errors, Solidity analysis, execution
│   └── src/generated/            Generated deployment manifest (real data)
├── scripts/start-dev.mjs         One-command startup
├── .env.example
└── README.md
```

### Design and accessibility

- Dark navy/cyan developer-tool visual language, with a light theme and system
  preference support.
- Responsive layout from 320px upward; sidebar collapses into a mobile drawer.
- Focus-visible rings, semantic tables and forms, ARIA labels on interactive
  controls, live-region toasts, keyboard-closable dialogs and a reduced-motion
  setting.
- Animations are restrained and stateful, not decorative fake charts.

---

## Troubleshooting

**The node is offline.**
Start it with `npm run chain`. Confirm <http://127.0.0.1:8545> responds to a
JSON-RPC request. The connection banner and Settings page show the exact RPC URL.

**`SimpleVault is not deployed at the configured address`.**
The node was restarted or the contract was deployed under a different process.
Click **Deploy fresh vault** in the banner or Settings, or run `npm run deploy`.

**A transaction link says the transaction is not found.**
Those hashes belong to a previous node process. Local chain history is in
memory. Deploy and create new transactions; old hashes are not recoverable after
a restart.

**Reset reports that it fell back to a fresh deployment.**
That is expected after a node restart: the old snapshot ID no longer exists.
A fresh vault was deployed automatically.

**Hardhat account mismatch during deploy.**
Start the node with the standard mnemonic (default behavior) or pass a matching
`HARDHAT_MNEMONIC` to both the node and the deploy command.

**Port 8545 or 5173 is already in use.**
Stop the conflicting process, or adjust `ETHERSIM_RPC_URL` and the Vite port.
The manifest RPC URL must match the node.

**Type errors or a production build fails.**
Run `npm run typecheck` from the root. The frontend is strict TypeScript with
unused-locals checks enabled.

---

## Limitations and safety

- This is an educational local lab, not a production wallet or a DeFi product.
- There is no peer-to-peer consensus, mempool, validator set or real economic
  security in the Hardhat automine setup.
- The vault is not audited, has no upgradeability and is not intended to hold
  real assets.
- Private keys are intentionally exposed for teaching. Never use this pattern
  with real keys.
- The seven-stage visualizer is an educational model built around real evidence.

Use it to make Ethereum mechanics visible, then verify the underlying chain data
yourself in the explorer.
