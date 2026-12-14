import hardhatEthers from "@nomicfoundation/hardhat-ethers";
import hardhatEthersChaiMatchers from "@nomicfoundation/hardhat-ethers-chai-matchers";
import hardhatMocha from "@nomicfoundation/hardhat-mocha";
import hardhatNetworkHelpers from "@nomicfoundation/hardhat-network-helpers";
import { defineConfig } from "hardhat/config";

export default defineConfig({
  plugins: [
    hardhatEthers,
    hardhatEthersChaiMatchers,
    hardhatMocha,
    hardhatNetworkHelpers,
  ],
  solidity: {
    profiles: {
      default: {
        version: "0.8.39",
        settings: {
          optimizer: {
            enabled: true,
            runs: 200,
          },
        },
      },
      production: {
        version: "0.8.39",
        settings: {
          optimizer: {
            enabled: true,
            runs: 500,
          },
        },
      },
    },
  },
  networks: {
    // Used by `npx hardhat node`; the network named `node` is Hardhat's
    // reserved local-node configuration.
    node: {
      type: "edr-simulated",
      chainType: "l1",
      // Let intentionally reverting transactions be mined and returned with
      // status 0 so EtherSim can show the real failed receipt and gas paid.
      throwOnTransactionFailures: false,
    },
    hardhatMainnet: {
      type: "edr-simulated",
      chainType: "l1",
    },
    localhost: {
      type: "http",
      chainType: "l1",
      url: process.env.ETHERSIM_RPC_URL ?? "http://127.0.0.1:8545",
    },
  },
});
