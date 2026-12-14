import type { InterfaceAbi } from "ethers";

export type UserId = "alice" | "bob" | "charlie";

export type ThemeMode = "dark" | "light" | "system";

export type ConnectionStatus = "connecting" | "online" | "offline";

export type DeploymentStatus =
  | "checking"
  | "ready"
  | "missing"
  | "wrong-network"
  | "offline";

export interface LocalUser {
  id: UserId;
  name: string;
  address: string;
  privateKey: string;
}

export interface LocalAccount {
  address: string;
  privateKey: string;
}

export interface DeploymentConfig {
  generatedAt: string;
  network: {
    name: string;
    chainId: number;
    rpcUrl: string;
  };
  contract: {
    name: string;
    address: string;
    deployer: string;
    deploymentTxHash: string;
    deploymentBlock: number;
    deploymentGasUsed: string;
    snapshotId: string;
    compilerVersion: string;
    optimizer: {
      enabled: boolean;
      runs: number;
    };
    abi: InterfaceAbi;
    bytecode: string;
    source: string;
  };
  accounts: {
    deployer: LocalAccount;
    users: LocalUser[];
  };
}

/** On-chain deployment metadata. Can be updated after an in-app reset or redeploy. */
export interface RuntimeDeployment {
  address: string;
  txHash: string;
  blockNumber: number;
  gasUsed: string;
  deployedAt: string;
  chainId: number;
  snapshotId: string;
}

export type TransactionStatus = "success" | "failed" | "pending";

export type VaultOperation = "deposit" | "withdraw" | "deploy" | "receive" | "unknown";

export interface DecodedArg {
  name: string;
  type: string;
  value: string;
}

export interface DecodedLog {
  eventName: string;
  args: DecodedArg[];
  address: string;
  logIndex: number;
  topics: string[];
  data: string;
}

export interface TransactionSummary {
  hash: string;
  blockNumber: number;
  blockHash: string;
  timestamp: number;
  from: string;
  to: string | null;
  value: bigint;
  gasLimit: bigint;
  gasUsed: bigint;
  gasPrice: bigint;
  fee: bigint;
  status: TransactionStatus;
  operation: VaultOperation;
  functionName: string;
  functionArgs: DecodedArg[];
  input: string;
  nonce: number;
  transactionIndex: number;
  chainId: number;
  type: number;
  signature: {
    r: string;
    s: string;
    v: number;
  } | null;
  isDeployment: boolean;
  accountId: UserId | null;
  accountName: string | null;
}

export interface StateSnapshot {
  walletBalance: bigint;
  vaultBalance: bigint;
  depositedBalance: bigint;
}

export interface StateComparison {
  before: StateSnapshot;
  after: StateSnapshot;
  changed: boolean;
}

export interface ExecutionTrace {
  stepCount: number;
  opcodeCounts: Array<{ opcode: string; count: number }>;
  gas: number;
}

export interface TransactionDetail extends TransactionSummary {
  logs: DecodedLog[];
  state: StateComparison;
  revertReason: string | null;
  trace: ExecutionTrace | null;
  blockTimestamp: number;
}

export interface BlockSummary {
  number: number;
  hash: string;
  parentHash: string;
  timestamp: number;
  transactionCount: number;
  gasUsed: bigint;
  gasLimit: bigint;
}

export interface BlockDetail extends BlockSummary {
  transactions: TransactionSummary[];
  miner: string;
}

export interface AccountState {
  id: UserId;
  name: string;
  address: string;
  walletBalance: bigint;
  depositedBalance: bigint;
  share: number;
}

export interface VaultSnapshot {
  totalDeposits: bigint;
  contractBalance: bigint;
  accounts: AccountState[];
  blockNumber: number;
}

export interface LabError extends Error {
  code?: string;
  cause?: unknown;
}

export interface CheckResult {
  id: string;
  label: string;
  expression: string;
  status: "passed" | "failed" | "skipped";
  explanation: string;
}

export interface RecentActivity {
  transactions: TransactionSummary[];
  failedCount: number;
  successCount: number;
  totalGasUsed: bigint;
  totalFees: bigint;
}

export interface HistoryResult {
  transactions: TransactionSummary[];
  truncated: boolean;
  fromBlock: number;
  latestBlock: number;
  totalBlocks: number;
  failedCount: number;
  successCount: number;
  totalGasUsed: bigint;
  totalFees: bigint;
}

