interface EthersLikeError {
  reason?: string;
  shortMessage?: string;
  message?: string;
  code?: string;
  data?: string;
  error?: {
    message?: string;
    data?: string;
  };
  info?: {
    error?: {
      message?: string;
      data?: string;
    };
  };
  receipt?: unknown;
  revert?: {
    reason?: string;
    name?: string;
    args?: unknown[];
  };
}

function getErrorMessage(error: unknown): string {
  if (typeof error === "string") return error;
  if (error instanceof Error) return error.message;
  if (typeof error === "object" && error !== null) {
    const candidate = error as EthersLikeError;
    return (
      candidate.shortMessage ??
      candidate.reason ??
      candidate.info?.error?.message ??
      candidate.error?.message ??
      candidate.message ??
      "Unknown error"
    );
  }
  return "Unknown error";
}

export function extractRevertReason(error: unknown): string | null {
  if (!error || typeof error !== "object") return null;
  const candidate = error as EthersLikeError;

  const direct =
    candidate.reason ??
    candidate.revert?.reason ??
    candidate.shortMessage;
  if (direct && direct.toLowerCase().includes("revert")) {
    return cleanRevertMessage(direct);
  }

  const nested =
    candidate.info?.error?.message ??
    candidate.error?.message ??
    candidate.message;
  if (nested && nested.toLowerCase().includes("revert")) {
    return cleanRevertMessage(nested);
  }

  if (direct) {
    return cleanRevertMessage(direct);
  }

  return null;
}

export function cleanRevertMessage(message: string): string {
  return message
    .replace(/^execution reverted:\s*/i, "")
    .replace(/^Error:\s*/i, "")
    .replace(/\s*\(action=.*$/i, "")
    .trim();
}

export function friendlyError(error: unknown): string {
  const message = getErrorMessage(error);

  if (
    message.includes("ECONNREFUSED") ||
    message.includes("could not detect network") ||
    message.includes("failed to fetch") ||
    message.includes("network changed")
  ) {
    return "The local Hardhat node is not reachable. Start it with `npm run chain` and try again.";
  }

  if (message.includes("insufficient funds")) {
    return "This account does not have enough ETH to cover the value plus gas.";
  }

  if (message.includes("nonce has already been used")) {
    return "This transaction used an outdated nonce. Refresh the lab and try again.";
  }

  if (message.includes("replacement transaction underpriced")) {
    return "A transaction with the same nonce is already pending. Wait for it to be mined.";
  }

  if (message.includes("user rejected")) {
    return "The transaction was rejected before it reached the node.";
  }

  if (message.toLowerCase().includes("execution reverted")) {
    return extractRevertReason(error) ?? cleanRevertMessage(message);
  }

  return message;
}

export function isNetworkError(error: unknown): boolean {
  const message = getErrorMessage(error).toLowerCase();
  return (
    message.includes("econnrefused") ||
    message.includes("could not detect network") ||
    message.includes("failed to fetch") ||
    message.includes("timeout") ||
    message.includes("network changed")
  );
}

export function errorToLabError(error: unknown): Error {
  const friendly = friendlyError(error);
  const labError = new Error(friendly) as Error & { cause?: unknown };
  labError.cause = error;
  return labError;
}
