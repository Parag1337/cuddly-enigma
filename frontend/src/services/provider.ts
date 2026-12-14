import { JsonRpcProvider } from "ethers";

import { EXPECTED_CHAIN_ID, RPC_URL } from "../config/deployment";

/**
 * A single provider for the whole app. The network is static because this lab
 * only ever talks to the configured local Hardhat node.
 */
export const provider = new JsonRpcProvider(
  RPC_URL,
  { chainId: EXPECTED_CHAIN_ID, name: "hardhat" },
  {
    staticNetwork: true,
    polling: true,
    pollingInterval: 1200,
    cacheTimeout: -1,
  },
);

export async function getActualChainId(): Promise<number> {
  const chainIdHex = (await provider.send("eth_chainId", [])) as string;
  return Number(BigInt(chainIdHex));
}
