import {
  Contract,
  Interface,
  type Block,
  type InterfaceAbi,
  type Log,
  type TransactionReceipt,
  type TransactionResponse,
} from "ethers";

import { baseDeployment, LAB } from "../config/deployment";
import type {
  AccountState,
  BlockDetail,
  BlockSummary,
  DecodedArg,
  DecodedLog,
  ExecutionTrace,
  HistoryResult,
  LocalUser,
  RuntimeDeployment,
  StateComparison,
  StateSnapshot,
  TransactionDetail,
  TransactionStatus,
  TransactionSummary,
  UserId,
  VaultSnapshot,
  VaultOperation,
} from "../types";
import { cleanRevertMessage, extractRevertReason } from "../utils/errors";
import { getActualChainId, provider } from "./provider";

const vaultInterface = new Interface(baseDeployment.contract.abi as InterfaceAbi);
const usersByAddress = new Map(
  baseDeployment.accounts.users.map((user) => [
    user.address.toLowerCase(),
    user,
  ]),
);

const summaryCache = new Map<string, TransactionSummary>();
const detailCache = new Map<string, TransactionDetail>();
let historyCache:
  | {
      key: string;
      result: HistoryResult;
      fetchedAt: number;
    }
  | null = null;

export interface ContractRef {
  address: string;
  deploymentBlock: number;
  deploymentTxHash: string;
}

export function toContractRef(runtime: RuntimeDeployment): ContractRef {
  return {
    address: runtime.address,
    deploymentBlock: runtime.blockNumber,
    deploymentTxHash: runtime.txHash,
  };
}

export function clearChainCache(): void {
  summaryCache.clear();
  detailCache.clear();
  historyCache = null;
}

async function mapWithConcurrency<T, R>(
  items: T[],
  limit: number,
  fn: (item: T) => Promise<R>,
): Promise<R[]> {
  const results = new Array<R>(items.length);
  let cursor = 0;

  async function worker(): Promise<void> {
    while (cursor < items.length) {
      const index = cursor;
      cursor += 1;
      results[index] = await fn(items[index]);
    }
  }

  const workers = Array.from(
    { length: Math.min(limit, items.length) },
    () => worker(),
  );
  await Promise.all(workers);
  return results;
}

function formatArgValue(value: unknown): string {
  if (typeof value === "bigint") return value.toString();
  if (Array.isArray(value)) {
    return `[${value.map((item) => formatArgValue(item)).join(", ")}]`;
  }
  if (typeof value === "boolean") return value ? "true" : "false";
  if (value === null || value === undefined) return "—";
  return String(value);
}

interface DecodedCall {
  operation: VaultOperation;
  functionName: string;
  args: DecodedArg[];
  isDeployment: boolean;
}

function decodeCall(
  tx: TransactionResponse,
  ref: ContractRef,
): DecodedCall {
  if (tx.to === null) {
    return {
      operation: "deploy",
      functionName: "Contract deployment",
      args: [],
      isDeployment: true,
    };
  }

  const isVault = tx.to.toLowerCase() === ref.address.toLowerCase();
  if (!isVault) {
    return {
      operation: "unknown",
      functionName: "ETH transfer",
      args: [],
      isDeployment: false,
    };
  }

  if (tx.data === "0x") {
    return {
      operation: "receive",
      functionName: "receive()",
      args: [],
      isDeployment: false,
    };
  }

  try {
    const parsed = vaultInterface.parseTransaction({
      data: tx.data,
      value: tx.value,
    });
    if (parsed === null) {
      return {
        operation: "unknown",
        functionName: "Unknown call",
        args: [],
        isDeployment: false,
      };
    }

    const args: DecodedArg[] = parsed.fragment.inputs.map((input, index) => ({
      name: input.name || `arg${index}`,
      type: input.type,
      value: formatArgValue(parsed.args[index]),
    }));

    const operation: VaultOperation =
      parsed.name === "deposit"
        ? "deposit"
        : parsed.name === "withdraw"
          ? "withdraw"
          : "unknown";

    return {
      operation,
      functionName: parsed.name,
      args,
      isDeployment: false,
    };
  } catch {
    return {
      operation: "receive",
      functionName: "receive()",
      args: [],
      isDeployment: false,
    };
  }
}

function findUser(address: string): LocalUser | null {
  return usersByAddress.get(address.toLowerCase()) ?? null;
}

async function buildSummary(
  tx: TransactionResponse,
  block: Block | null,
  receipt: TransactionReceipt | null,
  ref: ContractRef,
): Promise<TransactionSummary> {
  const cached = summaryCache.get(tx.hash);
  if (cached) return cached;

  const decoded = decodeCall(tx, ref);
  const user = findUser(tx.from);
  const gasPrice = receipt?.gasPrice ?? tx.gasPrice ?? 0n;
  const gasUsed = receipt?.gasUsed ?? 0n;
  const status: TransactionStatus = receipt
    ? receipt.status === 1
      ? "success"
      : "failed"
    : "pending";

  const summary: TransactionSummary = {
    hash: tx.hash,
    blockNumber: receipt?.blockNumber ?? tx.blockNumber ?? 0,
    blockHash: receipt?.blockHash ?? tx.blockHash ?? "",
    timestamp: block?.timestamp ?? 0,
    from: tx.from,
    to: tx.to,
    value: tx.value,
    gasLimit: tx.gasLimit,
    gasUsed,
    gasPrice,
    fee: gasUsed * gasPrice,
    status,
    operation: decoded.operation,
    functionName: decoded.functionName,
    functionArgs: decoded.args,
    input: tx.data,
    nonce: tx.nonce,
    transactionIndex: receipt?.index ?? tx.index ?? 0,
    chainId: tx.chainId !== undefined && tx.chainId !== null ? Number(tx.chainId) : 0,
    type: tx.type ?? 0,
    signature: tx.signature
      ? {
          r: tx.signature.r,
          s: tx.signature.s,
          v: tx.signature.yParity ?? tx.signature.v,
        }
      : null,
    isDeployment: decoded.isDeployment,
    accountId: (user?.id as UserId | undefined) ?? null,
    accountName: user?.name ?? null,
  };

  if (receipt !== null) {
    summaryCache.set(tx.hash, summary);
  }

  return summary;
}

async function getBlockWithTransactions(
  blockNumber: number,
): Promise<Block | null> {
  return provider.getBlock(blockNumber, true);
}

function blockTransactions(block: Block): TransactionResponse[] {
  if (block.prefetchedTransactions.length > 0) {
    return block.prefetchedTransactions;
  }
  return [];
}

export async function fetchChainHistory(
  ref: ContractRef,
): Promise<HistoryResult> {
  const latestBlock = await provider.getBlockNumber();
  const emptyResult: HistoryResult = {
    transactions: [],
    truncated: false,
    fromBlock: ref.deploymentBlock,
    latestBlock,
    totalBlocks: 0,
    failedCount: 0,
    successCount: 0,
    totalGasUsed: 0n,
    totalFees: 0n,
  };

  if (latestBlock < ref.deploymentBlock) {
    return emptyResult;
  }

  const cacheKey = `${ref.address.toLowerCase()}:${ref.deploymentBlock}:${ref.deploymentTxHash}:${latestBlock}`;
  if (
    historyCache !== null &&
    historyCache.key === cacheKey &&
    Date.now() - historyCache.fetchedAt < 2500
  ) {
    return historyCache.result;
  }

  const fromBlock = Math.max(
    ref.deploymentBlock,
    latestBlock - LAB.historyBlockLimit + 1,
  );
  const blockNumbers = Array.from(
    { length: latestBlock - fromBlock + 1 },
    (_, index) => fromBlock + index,
  );

  const blocks = await mapWithConcurrency(blockNumbers, 8, async (number) =>
    getBlockWithTransactions(number),
  );

  const relevant: Array<{
    tx: TransactionResponse;
    block: Block;
  }> = [];

  for (const block of blocks) {
    if (block === null) continue;
    for (const tx of blockTransactions(block)) {
      const isVault =
        tx.to?.toLowerCase() === ref.address.toLowerCase();
      const isDeployment =
        tx.hash.toLowerCase() === ref.deploymentTxHash.toLowerCase();
      if (isVault || isDeployment) {
        relevant.push({ tx, block });
      }
    }
  }

  const receipts = await mapWithConcurrency(relevant, 12, ({ tx }) =>
    provider.getTransactionReceipt(tx.hash),
  );

  const transactions = await Promise.all(
    relevant.map(({ tx, block }, index) =>
      buildSummary(tx, block, receipts[index], ref),
    ),
  );

  transactions.sort((a, b) => {
    if (a.blockNumber !== b.blockNumber) {
      return b.blockNumber - a.blockNumber;
    }
    return b.transactionIndex - a.transactionIndex;
  });

  const failedCount = transactions.filter(
    (tx) => tx.status === "failed",
  ).length;
  const successCount = transactions.filter(
    (tx) => tx.status === "success",
  ).length;
  const totalGasUsed = transactions.reduce(
    (total, tx) => total + tx.gasUsed,
    0n,
  );
  const totalFees = transactions.reduce(
    (total, tx) => total + tx.fee,
    0n,
  );

  const result: HistoryResult = {
    transactions,
    truncated: fromBlock > ref.deploymentBlock,
    fromBlock,
    latestBlock,
    totalBlocks: latestBlock - fromBlock + 1,
    failedCount,
    successCount,
    totalGasUsed,
    totalFees,
  };

  historyCache = { key: cacheKey, result, fetchedAt: Date.now() };
  return result;
}

export interface TransactionPage {
  transactions: TransactionSummary[];
  latestBlock: number;
  page: number;
  pageSize: number;
  totalTransactions: number;
  totalPages: number;
  fromBlock: number;
  truncated: boolean;
}

/**
 * Reads every transaction from the most recent blocks (up to the lab history
 * window) so the explorer can page through all chain activity, not only calls
 * to SimpleVault. Pagination is applied after the real chain data is collected.
 */
export async function fetchTransactionPage(
  ref: ContractRef,
  page: number,
  pageSize = 10,
  addressFilter: string | null = null,
): Promise<TransactionPage> {
  const latestBlock = await provider.getBlockNumber();
  const fromBlock = Math.max(0, latestBlock - LAB.historyBlockLimit + 1);
  const numbers = Array.from(
    { length: latestBlock - fromBlock + 1 },
    (_, index) => fromBlock + index,
  );

  const blocks = await mapWithConcurrency(numbers, 8, (number) =>
    getBlockWithTransactions(number),
  );

  const entries: Array<{
    tx: TransactionResponse;
    block: Block;
  }> = [];

  for (const block of blocks) {
    if (block === null) continue;
    const txs = blockTransactions(block);
    if (txs.length === 0 && block.transactions.length === 0) continue;
    // Fallback for nodes that do not return prefetched transactions.
    const resolved =
      txs.length > 0
        ? txs
        : (
            await Promise.all(
              block.transactions.map((hash) => provider.getTransaction(hash)),
            )
          ).filter((tx): tx is TransactionResponse => tx !== null);
    for (const tx of resolved) {
      entries.push({ tx, block });
    }
  }

  const receipts = await mapWithConcurrency(entries, 12, ({ tx }) =>
    provider.getTransactionReceipt(tx.hash),
  );

  const summaries = (
    await Promise.all(
      entries.map(({ tx, block }, index) =>
        buildSummary(tx, block, receipts[index], ref),
      ),
    )
  ).filter((summary) => {
    if (addressFilter === null) return true;
    const target = addressFilter.toLowerCase();
    return (
      summary.from.toLowerCase() === target ||
      summary.to?.toLowerCase() === target
    );
  });

  summaries.sort((a, b) => {
    if (a.blockNumber !== b.blockNumber) {
      return b.blockNumber - a.blockNumber;
    }
    return b.transactionIndex - a.transactionIndex;
  });

  const totalTransactions = summaries.length;
  const totalPages = Math.max(1, Math.ceil(totalTransactions / pageSize));
  const safePage = Math.min(Math.max(1, page), totalPages);
  const start = (safePage - 1) * pageSize;

  return {
    transactions: summaries.slice(start, start + pageSize),
    latestBlock,
    page: safePage,
    pageSize,
    totalTransactions,
    totalPages,
    fromBlock,
    truncated: fromBlock > 0,
  };
}

export interface BlockPage {
  blocks: BlockSummary[];
  latestBlock: number;
  page: number;
  pageSize: number;
  totalBlocks: number;
  totalPages: number;
}

export async function fetchBlocksPage(
  page: number,
  pageSize = 10,
): Promise<BlockPage> {
  const latestBlock = await provider.getBlockNumber();
  const totalBlocks = latestBlock + 1;
  const totalPages = Math.max(1, Math.ceil(totalBlocks / pageSize));
  const safePage = Math.min(Math.max(1, page), totalPages);
  const end = latestBlock - (safePage - 1) * pageSize;
  const start = Math.max(0, end - pageSize + 1);
  const numbers = Array.from(
    { length: Math.max(0, end - start + 1) },
    (_, index) => start + index,
  );

  const blocks = await mapWithConcurrency(numbers, 6, (number) =>
    provider.getBlock(number),
  );

  return {
    blocks: blocks
      .filter((block): block is Block => block !== null)
      .map((block) => ({
        number: block.number,
        hash: block.hash ?? "",
        parentHash: block.parentHash,
        timestamp: block.timestamp,
        transactionCount: block.transactions.length,
        gasUsed: block.gasUsed,
        gasLimit: block.gasLimit,
      }))
      .sort((a, b) => b.number - a.number),
    latestBlock,
    page: safePage,
    pageSize,
    totalBlocks,
    totalPages,
  };
}

export type HashClassification =
  | { kind: "transaction" }
  | { kind: "block"; number: number };

export async function classifyHash(
  hash: string,
): Promise<HashClassification | null> {
  try {
    const tx = await provider.getTransaction(hash);
    if (tx !== null) return { kind: "transaction" };
  } catch {
    // Not a transaction hash; try a block hash next.
  }
  try {
    const block = await provider.getBlock(hash);
    if (block !== null) return { kind: "block", number: block.number };
  } catch {
    // Neither a transaction nor a block.
  }
  return null;
}

export async function fetchRecentBlocks(limit = 12): Promise<BlockSummary[]> {
  const latest = await provider.getBlockNumber();
  const from = Math.max(0, latest - limit + 1);
  const numbers = Array.from(
    { length: latest - from + 1 },
    (_, index) => from + index,
  );
  const blocks = await mapWithConcurrency(numbers, 6, (number) =>
    provider.getBlock(number),
  );

  return blocks
    .filter((block): block is Block => block !== null)
    .map((block) => ({
      number: block.number,
      hash: block.hash ?? "",
      parentHash: block.parentHash,
      timestamp: block.timestamp,
      transactionCount: block.transactions.length,
      gasUsed: block.gasUsed,
      gasLimit: block.gasLimit,
    }))
    .sort((a, b) => b.number - a.number);
}

export async function fetchBlockDetail(
  number: number,
  ref: ContractRef,
): Promise<BlockDetail> {
  const block = await provider.getBlock(number, true);
  if (block === null) {
    throw new Error(`Block ${number} was not found on the local node.`);
  }

  let txs = blockTransactions(block);
  if (txs.length === 0 && block.transactions.length > 0) {
    txs = (
      await Promise.all(
        block.transactions.map((hash) => provider.getTransaction(hash)),
      )
    ).filter((tx): tx is TransactionResponse => tx !== null);
  }

  const receipts = await mapWithConcurrency(txs, 8, (tx) =>
    provider.getTransactionReceipt(tx.hash),
  );

  const transactions = await Promise.all(
    txs.map((tx, index) => buildSummary(tx, block, receipts[index], ref)),
  );

  return {
    number: block.number,
    hash: block.hash ?? "",
    parentHash: block.parentHash,
    timestamp: block.timestamp,
    transactionCount: txs.length,
    gasUsed: block.gasUsed,
    gasLimit: block.gasLimit,
    transactions,
    miner: block.miner,
  };
}

function decodeLogs(logs: readonly Log[]): DecodedLog[] {
  return logs.map((log) => {
    try {
      const parsed = vaultInterface.parseLog({
        topics: [...log.topics],
        data: log.data,
      });
      if (parsed !== null) {
        return {
          eventName: parsed.name,
          args: parsed.fragment.inputs.map((input, index) => ({
            name: input.name || `arg${index}`,
            type: input.type,
            value: formatArgValue(parsed.args[index]),
          })),
          address: log.address,
          logIndex: log.index,
          topics: [...log.topics],
          data: log.data,
        };
      }
    } catch {
      // Fall through to the raw log representation.
    }

    return {
      eventName: "Raw log",
      args: [],
      address: log.address,
      logIndex: log.index,
      topics: [...log.topics],
      data: log.data,
    };
  });
}

async function readStateAt(
  tag: number,
  from: string,
  ref: ContractRef,
): Promise<StateSnapshot> {
  const contract = new Contract(
    ref.address,
    baseDeployment.contract.abi as InterfaceAbi,
    provider,
  );

  const walletBalance = await provider.getBalance(from, tag);

  if (tag < ref.deploymentBlock) {
    return {
      walletBalance,
      vaultBalance: 0n,
      depositedBalance: 0n,
    };
  }

  const [vaultBalance, depositedBalance] = await Promise.all([
    provider.getBalance(ref.address, tag),
    contract.deposits(from, { blockTag: tag }) as Promise<bigint>,
  ]);

  return {
    walletBalance,
    vaultBalance,
    depositedBalance,
  };
}

async function buildStateComparison(
  tx: TransactionResponse,
  receipt: TransactionReceipt,
  ref: ContractRef,
): Promise<StateComparison> {
  const beforeTag = Math.max(0, receipt.blockNumber - 1);
  const afterTag = receipt.blockNumber;

  const [before, after] = await Promise.all([
    readStateAt(beforeTag, tx.from, ref),
    readStateAt(afterTag, tx.from, ref),
  ]);

  return {
    before,
    after,
    changed:
      before.walletBalance !== after.walletBalance ||
      before.vaultBalance !== after.vaultBalance ||
      before.depositedBalance !== after.depositedBalance,
  };
}

async function replayRevertReason(
  tx: TransactionResponse,
  receipt: TransactionReceipt,
  ref: ContractRef,
): Promise<string | null> {
  if (receipt.status !== 0 || tx.to === null) {
    return null;
  }

  let parsed: ReturnType<typeof vaultInterface.parseTransaction>;
  try {
    parsed = vaultInterface.parseTransaction({
      data: tx.data,
      value: tx.value,
    });
  } catch {
    return null;
  }

  if (parsed === null) {
    return null;
  }

  const contract = new Contract(
    ref.address,
    baseDeployment.contract.abi as InterfaceAbi,
    provider,
  );
  const overrides = {
    from: tx.from,
    blockTag: receipt.blockNumber,
  };

  try {
    if (parsed.name === "deposit") {
      await contract.deposit.staticCall({ ...overrides, value: tx.value });
    } else if (parsed.name === "withdraw") {
      await contract.withdraw.staticCall(parsed.args[0], overrides);
    } else {
      return null;
    }
    return "The transaction reverted, but a replay at the same block did not return a reason string.";
  } catch (error) {
    return (
      extractRevertReason(error) ??
      cleanRevertMessage(
        error instanceof Error ? error.message : "Execution reverted.",
      )
    );
  }
}

export async function fetchTransactionDetail(
  hash: string,
  ref: ContractRef,
): Promise<TransactionDetail> {
  const cached = detailCache.get(hash);
  if (cached) return cached;

  const tx = await provider.getTransaction(hash);
  if (tx === null) {
    throw new Error(
      "This transaction was not found on the local node. It may have been cleared by a reset.",
    );
  }

  const [block, receipt] = await Promise.all([
    tx.blockNumber !== null ? provider.getBlock(tx.blockNumber) : null,
    provider.getTransactionReceipt(hash),
  ]);

  const summary = await buildSummary(tx, block, receipt, ref);

  if (receipt === null || block === null) {
    return {
      ...summary,
      logs: [],
      state: {
        before: {
          walletBalance: 0n,
          vaultBalance: 0n,
          depositedBalance: 0n,
        },
        after: {
          walletBalance: 0n,
          vaultBalance: 0n,
          depositedBalance: 0n,
        },
        changed: false,
      },
      revertReason: null,
      trace: null,
      blockTimestamp: 0,
    };
  }

  const [state, revertReason] = await Promise.all([
    buildStateComparison(tx, receipt, ref),
    replayRevertReason(tx, receipt, ref),
  ]);

  const detail: TransactionDetail = {
    ...summary,
    logs: decodeLogs(receipt.logs),
    state,
    revertReason,
    trace: null,
    blockTimestamp: block.timestamp,
  };

  detailCache.set(hash, detail);
  return detail;
}

interface StructLog {
  op: string;
  gas: number;
  gasCost: number;
  depth: number;
}

export async function fetchTransactionTrace(
  hash: string,
): Promise<ExecutionTrace | null> {
  try {
    const result = (await provider.send("debug_traceTransaction", [
      hash,
      {
        disableMemory: true,
        disableStack: true,
        disableStorage: true,
      },
    ])) as { structLogs?: StructLog[] };

    if (!Array.isArray(result.structLogs) || result.structLogs.length === 0) {
      return null;
    }

    const counts = new Map<string, number>();
    for (const log of result.structLogs) {
      counts.set(log.op, (counts.get(log.op) ?? 0) + 1);
    }

    const opcodeCounts = [...counts.entries()]
      .map(([opcode, count]) => ({ opcode, count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 8);

    return {
      stepCount: result.structLogs.length,
      opcodeCounts,
      gas: result.structLogs[0]?.gas ?? 0,
    };
  } catch {
    return null;
  }
}

export async function fetchVaultSnapshot(
  ref: ContractRef,
  users: LocalUser[],
): Promise<VaultSnapshot> {
  const contract = new Contract(
    ref.address,
    baseDeployment.contract.abi as InterfaceAbi,
    provider,
  );

  const [totalDeposits, contractBalance, blockNumber, ...balances] =
    await Promise.all([
      contract.totalDeposits() as Promise<bigint>,
      provider.getBalance(ref.address),
      provider.getBlockNumber(),
      ...users.flatMap((user) => [
        contract.deposits(user.address) as Promise<bigint>,
        provider.getBalance(user.address),
      ]),
    ]);

  const accounts: AccountState[] = users.map((user, index) => {
    const depositedBalance = balances[index * 2] as bigint;
    const walletBalance = balances[index * 2 + 1] as bigint;
    const share =
      totalDeposits > 0n
        ? Number((depositedBalance * 1_000_000n) / totalDeposits) / 10_000
        : 0;

    return {
      id: user.id,
      name: user.name,
      address: user.address,
      walletBalance,
      depositedBalance,
      share,
    };
  });

  return {
    totalDeposits,
    contractBalance,
    accounts,
    blockNumber,
  };
}

export interface NetworkSnapshot {
  chainId: number;
  blockNumber: number;
  gasPrice: bigint;
}

export async function fetchNetworkSnapshot(): Promise<NetworkSnapshot> {
  const [chainId, blockNumber, feeData] = await Promise.all([
    getActualChainId(),
    provider.getBlockNumber(),
    provider.getFeeData(),
  ]);

  return {
    chainId,
    blockNumber,
    gasPrice: feeData.gasPrice ?? 0n,
  };
}

export async function fetchCode(address: string): Promise<string> {
  return provider.getCode(address);
}

export async function fetchAccountBalance(address: string): Promise<bigint> {
  return provider.getBalance(address);
}
