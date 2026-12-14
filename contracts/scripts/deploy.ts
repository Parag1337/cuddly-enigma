/**
 * Deploys SimpleVault to the running local Hardhat node and generates the
 * frontend's deployment manifest. The manifest contains the real ABI,
 * bytecode, source, addresses and local development keys.
 *
 * Run with: npm run deploy
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { artifacts, network } from "hardhat";
import { HDNodeWallet } from "ethers";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const contractsRoot = path.resolve(__dirname, "..");
const repoRoot = path.resolve(contractsRoot, "..");
const generatedDir = path.join(repoRoot, "frontend", "src", "generated");
const outputFile = path.join(generatedDir, "deployment.json");

const RPC_URL = process.env.ETHERSIM_RPC_URL ?? "http://127.0.0.1:8545";
const DEFAULT_MNEMONIC =
  "test test test test test test test test test test test junk";
const MNEMONIC = process.env.HARDHAT_MNEMONIC ?? DEFAULT_MNEMONIC;

function deriveWallet(index: number): HDNodeWallet {
  return HDNodeWallet.fromPhrase(
    MNEMONIC,
    undefined,
    `m/44'/60'/0'/0/${index}`,
  );
}

async function main(): Promise<void> {
  const { ethers } = await network.connect({ network: "localhost" });
  const provider = ethers.provider;

  const networkInfo = await provider.getNetwork();
  const blockNumber = await provider.getBlockNumber();

  const signers = await ethers.getSigners();
  if (signers.length < 4) {
    throw new Error(
      "The local Hardhat node must expose at least 4 funded accounts.",
    );
  }

  const deployerWallet = deriveWallet(0);
  const userWallets = [deriveWallet(1), deriveWallet(2), deriveWallet(3)];
  const expectedAddresses = [
    deployerWallet.address,
    ...userWallets.map((wallet) => wallet.address),
  ];

  expectedAddresses.forEach((address, index) => {
    if (signers[index]?.address.toLowerCase() !== address.toLowerCase()) {
      throw new Error(
        `Account ${index} on the node (${signers[index]?.address}) does not match the derived local account (${address}). ` +
          "EtherSim expects the standard Hardhat development mnemonic. Start the node with `npm run chain` from a clean shell.",
      );
    }
  });

  console.log("EtherSim deployment");
  console.log(`  network       chain ${networkInfo.chainId}`);
  console.log(`  node block    ${blockNumber}`);
  console.log(`  deployer      ${signers[0].address}`);

  const vault = await ethers.deployContract("SimpleVault");
  await vault.waitForDeployment();

  const address = await vault.getAddress();
  const deploymentTx = vault.deploymentTransaction();
  if (deploymentTx === null) {
    throw new Error("Deployment transaction was not created.");
  }
  const receipt = await deploymentTx.wait();
  if (receipt === null) {
    throw new Error("Deployment transaction was not mined.");
  }

  // Capture a pristine post-deployment snapshot. EtherSim can revert to this
  // snapshot for a true lab reset without restarting the node.
  const snapshotId = (await provider.send("evm_snapshot", [])) as string;

  const artifact = await artifacts.readArtifact("SimpleVault");
  const sourcePath = path.join(contractsRoot, "contracts", "SimpleVault.sol");
  const source = fs.readFileSync(sourcePath, "utf8");

  let compilerVersion = "0.8.39";
  const buildInfoId = await artifacts.getBuildInfoId("SimpleVault");
  if (buildInfoId !== undefined) {
    const buildInfoPath = await artifacts.getBuildInfoPath(buildInfoId);
    if (buildInfoPath !== undefined) {
      const buildInfo = JSON.parse(fs.readFileSync(buildInfoPath, "utf8")) as {
        solcVersion?: string;
        solcLongVersion?: string;
      };
      compilerVersion =
        buildInfo.solcLongVersion ?? buildInfo.solcVersion ?? compilerVersion;
    }
  }

  const manifest = {
    generatedAt: new Date().toISOString(),
    network: {
      name: "Hardhat Local",
      chainId: Number(networkInfo.chainId),
      rpcUrl: RPC_URL,
    },
    contract: {
      name: artifact.contractName,
      address,
      deployer: signers[0].address,
      deploymentTxHash: deploymentTx.hash,
      deploymentBlock: receipt.blockNumber,
      deploymentGasUsed: receipt.gasUsed.toString(),
      snapshotId,
      compilerVersion,
      optimizer: { enabled: true, runs: 200 },
      abi: artifact.abi,
      bytecode: artifact.bytecode,
      source,
    },
    accounts: {
      deployer: {
        address: deployerWallet.address,
        privateKey: deployerWallet.privateKey,
      },
      users: [
        {
          id: "alice",
          name: "Alice",
          address: userWallets[0].address,
          privateKey: userWallets[0].privateKey,
        },
        {
          id: "bob",
          name: "Bob",
          address: userWallets[1].address,
          privateKey: userWallets[1].privateKey,
        },
        {
          id: "charlie",
          name: "Charlie",
          address: userWallets[2].address,
          privateKey: userWallets[2].privateKey,
        },
      ],
    },
  };

  fs.mkdirSync(generatedDir, { recursive: true });
  fs.writeFileSync(outputFile, `${JSON.stringify(manifest, null, 2)}\n`);

  // Verify the generated address is live before reporting success.
  const code = await provider.getCode(address);
  if (code === "0x") {
    throw new Error(`No bytecode found at ${address} after deployment.`);
  }

  console.log(`  contract      ${address}`);
  console.log(`  tx hash       ${deploymentTx.hash}`);
  console.log(`  block         ${receipt.blockNumber}`);
  console.log(`  gas used      ${receipt.gasUsed}`);
  console.log(`  snapshot      ${snapshotId}`);
  console.log(`  manifest      ${path.relative(repoRoot, outputFile)}`);
  console.log("Deployment complete. The frontend can now read real chain state.");
}

main().catch((error: unknown) => {
  console.error(error);
  process.exitCode = 1;
});
