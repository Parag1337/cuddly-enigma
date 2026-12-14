import { ContractFactory, Wallet } from "ethers";

import { baseDeployment } from "../config/deployment";
import type { RuntimeDeployment } from "../types";
import { clearChainCache } from "./chain";
import { getActualChainId, provider } from "./provider";

/**
 * Deploys a fresh SimpleVault from the compiled bytecode in the generated
 * manifest, using the local Hardhat deployer account. This is used when the
 * configured deployment is missing or when a snapshot reset is not available.
 */
export async function deployFreshVault(): Promise<RuntimeDeployment> {
  const deployer = new Wallet(
    baseDeployment.accounts.deployer.privateKey,
    provider,
  );

  const factory = new ContractFactory(
    baseDeployment.contract.abi,
    baseDeployment.contract.bytecode,
    deployer,
  );

  const contract = await factory.deploy({ gasLimit: 3_000_000n });
  const deploymentTx = contract.deploymentTransaction();
  if (deploymentTx === null) {
    throw new Error("The deployment transaction was not created.");
  }

  const receipt = await deploymentTx.wait();
  if (receipt === null) {
    throw new Error("The deployment transaction was not mined.");
  }
  if (receipt.status !== 1) {
    throw new Error("The deployment transaction reverted on the local node.");
  }

  const snapshotId = (await provider.send("evm_snapshot", [])) as string;
  const address = await contract.getAddress();
  const chainId = await getActualChainId();
  clearChainCache();

  return {
    address,
    txHash: deploymentTx.hash,
    blockNumber: receipt.blockNumber,
    gasUsed: receipt.gasUsed.toString(),
    deployedAt: new Date().toISOString(),
    chainId,
    snapshotId,
  };
}

/**
 * Reverts the local Hardhat node to the snapshot captured immediately after
 * deployment. This restores the empty vault, account balances and block height.
 * Returns the new snapshot id, or null if the old snapshot is no longer valid
 * (for example, after the node was restarted).
 */
export async function revertToSnapshot(
  snapshotId: string,
): Promise<string | null> {
  try {
    const reverted = (await provider.send("evm_revert", [
      snapshotId,
    ])) as boolean;

    if (!reverted) {
      return null;
    }

    const nextSnapshotId = (await provider.send("evm_snapshot", [])) as string;
    clearChainCache();
    return nextSnapshotId;
  } catch {
    return null;
  }
}
