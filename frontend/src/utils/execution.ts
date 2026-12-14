import type {
  CheckResult,
  DecodedArg,
  TransactionDetail,
} from "../types";
import { formatEth, shortAddress } from "./format";

export function transactionAmountWei(detail: TransactionDetail): bigint {
  if (detail.operation === "deposit" || detail.operation === "receive") {
    return detail.value;
  }
  if (detail.operation === "withdraw") {
    const raw = detail.functionArgs.find((arg) => arg.name === "amount")?.value;
    if (raw === undefined) return 0n;
    try {
      return BigInt(raw);
    } catch {
      return 0n;
    }
  }
  return 0n;
}

export function transactionTitle(detail: TransactionDetail): string {
  const amount = transactionAmountWei(detail);
  switch (detail.operation) {
    case "deposit":
      return amount > 0n
        ? `Deposit ${formatEth(amount, 6)} ETH`
        : "Zero-value deposit";
    case "withdraw":
      return amount > 0n
        ? `Withdraw ${formatEth(amount, 6)} ETH`
        : "Zero-value withdrawal";
    case "deploy":
      return "Deploy SimpleVault";
    case "receive":
      return "Plain ETH transfer";
    default:
      return detail.functionName;
  }
}

function reasonMatches(reason: string | null, fragment: string): boolean {
  return reason !== null && reason.toLowerCase().includes(fragment.toLowerCase());
}

export function buildContractChecks(detail: TransactionDetail): CheckResult[] {
  const checks: CheckResult[] = [];
  const reason = detail.revertReason ?? "";
  const failed = detail.status === "failed";
  const amount = transactionAmountWei(detail);
  const before = detail.state.before;

  if (detail.operation === "deposit") {
    const value = detail.value;
    checks.push({
      id: "deposit-nonzero",
      label: "Deposit value is not zero",
      expression: "require(msg.value > 0)",
      status:
        value > 0n
          ? "passed"
          : failed
            ? "failed"
            : "skipped",
      explanation:
        value > 0n
          ? `msg.value was ${formatEth(value, 6)} ETH, so execution continued.`
          : "msg.value was 0 wei. The first statement reverted before any state changed.",
    });

    checks.push({
      id: "deposit-effects",
      label: "Account and vault accounting",
      expression: "deposits[msg.sender] += msg.value; totalDeposits += msg.value",
      status: value > 0n ? "passed" : "skipped",
      explanation:
        value > 0n
          ? "The sender's deposit and the vault total were increased by msg.value."
          : "Effects are never reached when the require fails.",
    });

    checks.push({
      id: "deposit-event",
      label: "Deposit event",
      expression: "emit Deposit(msg.sender, msg.value, deposits[msg.sender], totalDeposits)",
      status: detail.status === "success" ? "passed" : "skipped",
      explanation:
        detail.status === "success"
          ? "The event was written into the transaction receipt."
          : "Reverted calls do not leave logs behind.",
    });

    return checks;
  }

  if (detail.operation === "withdraw") {
    const reentrant = reasonMatches(reason, "reentrant call");
    checks.push({
      id: "withdraw-lock",
      label: "Reentrancy lock is open",
      expression: "require(_lockStatus == 1)",
      status: reentrant ? "failed" : "passed",
      explanation: reentrant
        ? "A second withdraw() call arrived while _lockStatus was 2."
        : "The modifier saw _lockStatus == 1, set it to 2 for the call and restored it afterwards.",
    });

    checks.push({
      id: "withdraw-nonzero",
      label: "Withdrawal is not zero",
      expression: "require(amount > 0)",
      status:
        amount > 0n
          ? "passed"
          : failed && reasonMatches(reason, "greater than zero")
            ? "failed"
            : amount === 0n && failed
              ? "failed"
              : "skipped",
      explanation:
        amount > 0n
          ? `amount was ${formatEth(amount, 6)} ETH.`
          : "amount was 0 wei, so the contract rejected the call.",
    });

    const amountCovers = before.depositedBalance >= amount;
    const insufficient =
      failed && reasonMatches(reason, "insufficient deposited balance");
    checks.push({
      id: "withdraw-balance",
      label: "Amount fits the deposited balance",
      expression: "require(amount <= deposits[msg.sender])",
      status:
        amountCovers && !insufficient
          ? "passed"
          : insufficient || (failed && amount > before.depositedBalance)
            ? "failed"
            : "skipped",
      explanation:
        amountCovers && !insufficient
          ? `Requested ${formatEth(amount, 6)} ETH against a deposited balance of ${formatEth(before.depositedBalance, 6)} ETH.`
          : `Requested ${formatEth(amount, 6)} ETH against only ${formatEth(before.depositedBalance, 6)} ETH deposited.`,
    });

    checks.push({
      id: "withdraw-interaction",
      label: "ETH transfer succeeds",
      expression: "payable(msg.sender).call{value: amount}(\"\")",
      status:
        detail.status === "success"
          ? "passed"
          : reasonMatches(reason, "ETH transfer failed")
            ? "failed"
            : "skipped",
      explanation:
        detail.status === "success"
          ? "The external call returned true after accounting had already been updated."
          : "The interaction is last. A failed require before it means the transfer was never attempted.",
    });

    return checks;
  }

  if (detail.operation === "receive") {
    checks.push({
      id: "receive-revert",
      label: "Plain transfers are rejected",
      expression: 'receive() { revert("SimpleVault: use deposit()"); }',
      status: "failed",
      explanation:
        "Sending ETH without calldata enters receive(), which always reverts so deposits must go through deposit().",
    });
    return checks;
  }

  if (detail.operation === "deploy") {
    checks.push({
      id: "deploy-constructor",
      label: "Constructor completed",
      expression: "SimpleVault constructor (no arguments)",
      status: "passed",
      explanation:
        "The constructor sets _lockStatus = 1. The deployment succeeded and bytecode now lives at the new address.",
    });
    return checks;
  }

  return checks;
}

export function eventArgForDisplay(arg: DecodedArg): string {
  if (arg.type === "address") return shortAddress(arg.value);
  if (
    arg.type.startsWith("uint") &&
    ["amount", "accountBalance", "vaultBalance"].includes(arg.name)
  ) {
    try {
      return `${formatEth(BigInt(arg.value), 6)} ETH`;
    } catch {
      return arg.value;
    }
  }
  return arg.value;
}

export function failureExplanation(detail: TransactionDetail): string {
  if (detail.status === "pending") {
    return "The transaction has been broadcast but no receipt has been produced yet.";
  }
  if (detail.revertReason) return detail.revertReason;
  if (detail.operation === "receive") {
    return "SimpleVault: use deposit()";
  }
  return "The EVM reverted during execution. State changes were rolled back, but gas was consumed.";
}
