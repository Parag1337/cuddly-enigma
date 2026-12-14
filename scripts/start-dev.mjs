#!/usr/bin/env node
/**
 * One-command EtherSim development startup.
 *
 * 1. Reuses a running Hardhat node, or starts one and owns its lifetime.
 * 2. Deploys SimpleVault when the manifest contract is missing.
 * 3. Starts Vite on http://localhost:5173.
 * 4. Shuts down only the processes this script started.
 */
import { spawn } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const RPC_URL = process.env.ETHERSIM_RPC_URL ?? "http://127.0.0.1:8545";
const MANIFEST_PATH = path.join(
  ROOT,
  "frontend",
  "src",
  "generated",
  "deployment.json",
);
const IS_WINDOWS = process.platform === "win32";
const NPM = IS_WINDOWS ? "npm.cmd" : "npm";

let ownsChain = false;
let shuttingDown = false;
let chainProcess = null;
let viteProcess = null;

function log(message) {
  console.log(`\x1b[36m[ethersim]\x1b[0m ${message}`);
}

function warn(message) {
  console.warn(`\x1b[33m[ethersim]\x1b[0m ${message}`);
}

async function rpc(method, params = []) {
  const response = await fetch(RPC_URL, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }),
    signal: AbortSignal.timeout(1500),
  });
  if (!response.ok) {
    throw new Error(`RPC HTTP ${response.status}`);
  }
  const payload = await response.json();
  if (payload.error) {
    throw new Error(payload.error.message ?? "RPC error");
  }
  return payload.result;
}

async function chainIsUp() {
  try {
    await rpc("eth_chainId");
    return true;
  } catch {
    return false;
  }
}

function readManifest() {
  try {
    const raw = fs.readFileSync(MANIFEST_PATH, "utf8");
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

async function manifestContractIsLive() {
  const manifest = readManifest();
  const address = manifest?.contract?.address;
  if (typeof address !== "string" || !/^0x[0-9a-fA-F]{40}$/.test(address)) {
    return false;
  }
  try {
    const code = await rpc("eth_getCode", [address, "latest"]);
    return typeof code === "string" && code !== "0x" && code !== "0x0";
  } catch {
    return false;
  }
}

async function waitFor(label, predicate, timeoutMs) {
  const deadline = Date.now() + timeoutMs;
  let lastError = null;
  while (Date.now() < deadline) {
    try {
      if (await predicate()) return true;
    } catch (error) {
      lastError = error;
    }
    await new Promise((resolve) => setTimeout(resolve, 400));
  }
  if (lastError) {
    warn(`${label} did not become ready: ${lastError.message}`);
  }
  return false;
}

function runOnce(args, label) {
  return new Promise((resolve, reject) => {
    log(label);
    const child = spawn(NPM, args, {
      cwd: ROOT,
      stdio: "inherit",
      env: process.env,
    });
    child.on("error", reject);
    child.on("exit", (code) => {
      if (code === 0) resolve();
      else reject(new Error(`${label} exited with code ${code ?? "unknown"}`));
    });
  });
}

function stopChild(child) {
  if (child === null || child.exitCode !== null) return;
  try {
    child.kill("SIGTERM");
  } catch {
    // Process may already be gone.
  }
}

function shutdown(code = 0) {
  if (shuttingDown) return;
  shuttingDown = true;
  stopChild(viteProcess);
  if (ownsChain) stopChild(chainProcess);
  const timer = setTimeout(() => process.exit(code), 350);
  timer.unref?.();
}

function wireProcessLifecycle() {
  process.on("SIGINT", () => shutdown(0));
  process.on("SIGTERM", () => shutdown(0));
  process.on("exit", () => {
    if (!shuttingDown) {
      shuttingDown = true;
      stopChild(viteProcess);
      if (ownsChain) stopChild(chainProcess);
    }
  });
}

async function main() {
  log(`EtherSim development startup · ${RPC_URL}`);
  wireProcessLifecycle();

  const alreadyOnline = await chainIsUp();

  if (alreadyOnline) {
    log("A JSON-RPC node is already running; reusing it.");
  } else {
    warn("No local node detected. Starting Hardhat…");
    chainProcess = spawn(NPM, ["--workspace", "contracts", "run", "node"], {
      cwd: ROOT,
      stdio: "inherit",
      env: process.env,
    });
    ownsChain = true;

    chainProcess.on("exit", (code) => {
      if (shuttingDown) return;
      warn(`Hardhat node exited (code ${code ?? "unknown"}).`);
      shutdown(code === 0 ? 0 : 1);
    });
    chainProcess.on("error", (error) => {
      warn(`Could not start Hardhat: ${error.message}`);
      shutdown(1);
    });

    const up = await waitFor(
      "Hardhat node",
      async () => (await rpc("eth_chainId")) !== null,
      60_000,
    );
    if (!up) {
      warn("Hardhat did not answer on the expected RPC endpoint.");
      shutdown(1);
      return;
    }
    log("Hardhat node is online.");
  }

  const contractLive = await manifestContractIsLive();
  if (contractLive) {
    log("The manifest contract has bytecode on chain; skipping deployment.");
    log("Run `npm run deploy` for a fresh vault and a new manifest.");
  } else {
    try {
      await runOnce(
        ["--workspace", "contracts", "run", "deploy"],
        "Deploying SimpleVault and regenerating the manifest…",
      );
    } catch (error) {
      warn(error instanceof Error ? error.message : String(error));
      warn("Deployment failed. The frontend can still open with recovery controls.");
    }
  }

  log("Starting Vite…");
  viteProcess = spawn(NPM, ["--workspace", "frontend", "run", "dev"], {
    cwd: ROOT,
    stdio: "inherit",
    env: process.env,
  });

  viteProcess.on("exit", (code) => {
    if (shuttingDown) return;
    observeViteExit(code);
  });
  viteProcess.on("error", (error) => {
    warn(`Could not start Vite: ${error.message}`);
    shutdown(1);
  });

  log("Frontend: http://localhost:5173");
  log("Press Ctrl+C to stop the processes started by this command.");
}

function observeViteExit(code) {
  warn(`Vite exited (code ${code ?? "unknown"}).`);
  if (ownsChain) {
    log("Stopping the Hardhat node started by this command.");
  }
  shutdown(code === 0 ? 0 : 1);
}

main().catch((error) => {
  warn(error instanceof Error ? error.message : String(error));
  shutdown(1);
});
