import { Interface, Wallet, type TransactionReceipt } from "ethers";

import { baseDeployment, LAB } from "../config/deployment";
import type { UserId } from "../types";
import { provider } from "./provider";

const vaultInterface = new Interface(baseDeployment.contract.abi);

export type VaultAction = "deposit" | "withdraw";

export interface SubmitVaultTransactionParams {
  userId: UserId;
  action: VaultAction;
  amountWei: bigint;
  contractAddress: string;
}

export interface SubmittedTransaction {
  hash: string;
  from: string;
}

/**
 * Signs and broadcasts a real transaction to the local Hardhat node. A fixed
 * gas limit is supplied so that intentionally reverting transactions are still
 * mined (and consume gas) instead of being blocked by gas estimation.
 */
export async function submitVaultTransaction(
  params: SubmitVaultTransactionParams,
): Promise<SubmittedTransaction> {
  const user = baseDeployment.accounts.users.find(
    (candidate) => candidate.id === params.userId,
  );

  if (!user) {
    throw new Error(`Unknown local account: ${params.userId}`);
  }

  const wallet = new Wallet(user.privateKey, provider);
  const data = vaultInterface.encodeFunctionData(
    params.action,
    params.action === "withdraw" ? [params.amountWei] : [],
  );

  const tx = await wallet.sendTransaction({
    to: params.contractAddress,
    data,
    value: params.action === "deposit" ? params.amountWei : 0n,
    gasLimit: LAB.gasLimit,
  });

  return { hash: tx.hash, from: wallet.address };
}

export async function waitForReceipt(
  hash: string,
  timeoutMs = 30_000,
): Promise<TransactionReceipt> {
  const receipt = await provider.waitForTransaction(hash, 1, timeoutMs);
  if (receipt === null) {
    throw new Error(
      "The local node did not return a receipt in time. Check that the Hardhat node is still running.",
    );
  }
  return receipt;
}
