import {
  useCallback,
  useEffect,
  useRef,
  useState,
} from "react";

import { baseDeployment } from "../config/deployment";
import { useLab } from "../context/LabContext";
import {
  fetchBlockDetail,
  fetchBlocksPage,
  fetchChainHistory,
  fetchRecentBlocks,
  fetchTransactionDetail,
  fetchTransactionPage,
  fetchTransactionTrace,
  fetchVaultSnapshot,
  type BlockPage,
  type TransactionPage,
} from "../services/chain";
import type {
  BlockDetail,
  BlockSummary,
  ExecutionTrace,
  HistoryResult,
  TransactionDetail,
  VaultSnapshot,
} from "../types";
import { friendlyError } from "../utils/errors";

interface AsyncState<T> {
  data: T | null;
  loading: boolean;
  error: string | null;
}

function isReady(
  connection: string,
  deploymentStatus: string,
): boolean {
  return connection === "online" && deploymentStatus === "ready";
}

export function useVaultSnapshot(): AsyncState<VaultSnapshot> & {
  refresh: () => void;
} {
  const { connection, deploymentStatus, blockNumber, contractRef, dataVersion } =
    useLab();
  const [state, setState] = useState<AsyncState<VaultSnapshot>>({
    data: null,
    loading: true,
    error: null,
  });
  const [manualTick, setManualTick] = useState(0);
  const ready = isReady(connection, deploymentStatus);

  useEffect(() => {
    if (!ready) {
      setState({ data: null, loading: false, error: null });
      return;
    }

    let cancelled = false;
    setState((current) => ({ ...current, loading: current.data === null }));

    fetchVaultSnapshot(contractRef, baseDeployment.accounts.users)
      .then((snapshot) => {
        if (cancelled) return;
        setState({ data: snapshot, loading: false, error: null });
      })
      .catch((error: unknown) => {
        if (cancelled) return;
        setState({ data: null, loading: false, error: friendlyError(error) });
      });

    return () => {
      cancelled = true;
    };
  }, [ready, blockNumber, contractRef, dataVersion, manualTick]);

  const refresh = useCallback(() => {
    setManualTick((tick) => tick + 1);
  }, []);

  return { ...state, refresh };
}

export function useChainHistory(): AsyncState<HistoryResult> & {
  refresh: () => void;
} {
  const { connection, deploymentStatus, blockNumber, contractRef, dataVersion } =
    useLab();
  const [state, setState] = useState<AsyncState<HistoryResult>>({
    data: null,
    loading: true,
    error: null,
  });
  const [manualTick, setManualTick] = useState(0);
  const ready = isReady(connection, deploymentStatus);

  useEffect(() => {
    if (!ready) {
      setState({ data: null, loading: false, error: null });
      return;
    }

    let cancelled = false;
    setState((current) => ({ ...current, loading: current.data === null }));

    fetchChainHistory(contractRef)
      .then((history) => {
        if (cancelled) return;
        setState({ data: history, loading: false, error: null });
      })
      .catch((error: unknown) => {
        if (cancelled) return;
        setState({ data: null, loading: false, error: friendlyError(error) });
      });

    return () => {
      cancelled = true;
    };
  }, [ready, blockNumber, contractRef, dataVersion, manualTick]);

  const refresh = useCallback(() => {
    setManualTick((tick) => tick + 1);
  }, []);

  return { ...state, refresh };
}

export function useRecentBlocks(
  limit = 10,
): AsyncState<BlockSummary[]> & { refresh: () => void } {
  const { connection, blockNumber, dataVersion } = useLab();
  const [state, setState] = useState<AsyncState<BlockSummary[]>>({
    data: null,
    loading: true,
    error: null,
  });
  const [manualTick, setManualTick] = useState(0);

  useEffect(() => {
    if (connection !== "online") {
      setState({ data: null, loading: false, error: null });
      return;
    }

    let cancelled = false;
    setState((current) => ({ ...current, loading: current.data === null }));

    fetchRecentBlocks(limit)
      .then((blocks) => {
        if (cancelled) return;
        setState({ data: blocks, loading: false, error: null });
      })
      .catch((error: unknown) => {
        if (cancelled) return;
        setState({ data: null, loading: false, error: friendlyError(error) });
      });

    return () => {
      cancelled = true;
    };
  }, [connection, blockNumber, limit, dataVersion, manualTick]);

  const refresh = useCallback(() => {
    setManualTick((tick) => tick + 1);
  }, []);

  return { ...state, refresh };
}

export function useBlocksPage(
  page: number,
  pageSize = 10,
): AsyncState<BlockPage> & { refresh: () => void } {
  const { connection, blockNumber, dataVersion } = useLab();
  const [state, setState] = useState<AsyncState<BlockPage>>({
    data: null,
    loading: true,
    error: null,
  });
  const [manualTick, setManualTick] = useState(0);

  useEffect(() => {
    if (connection !== "online") {
      setState({ data: null, loading: false, error: null });
      return;
    }

    let cancelled = false;
    setState((current) => ({ ...current, loading: current.data === null }));

    fetchBlocksPage(page, pageSize)
      .then((result) => {
        if (cancelled) return;
        setState({ data: result, loading: false, error: null });
      })
      .catch((error: unknown) => {
        if (cancelled) return;
        setState({ data: null, loading: false, error: friendlyError(error) });
      });

    return () => {
      cancelled = true;
    };
  }, [connection, blockNumber, dataVersion, manualTick, page, pageSize]);

  const refresh = useCallback(() => {
    setManualTick((tick) => tick + 1);
  }, []);

  return { ...state, refresh };
}

export function useTransactionsPage(
  page: number,
  pageSize = 10,
  addressFilter: string | null = null,
): AsyncState<TransactionPage> & { refresh: () => void } {
  const { connection, deploymentStatus, blockNumber, contractRef, dataVersion } =
    useLab();
  const [state, setState] = useState<AsyncState<TransactionPage>>({
    data: null,
    loading: true,
    error: null,
  });
  const [manualTick, setManualTick] = useState(0);
  const ready = isReady(connection, deploymentStatus);

  useEffect(() => {
    if (!ready) {
      setState({ data: null, loading: false, error: null });
      return;
    }

    let cancelled = false;
    setState((current) => ({ ...current, loading: current.data === null }));

    fetchTransactionPage(contractRef, page, pageSize, addressFilter)
      .then((result) => {
        if (cancelled) return;
        setState({ data: result, loading: false, error: null });
      })
      .catch((error: unknown) => {
        if (cancelled) return;
        setState({ data: null, loading: false, error: friendlyError(error) });
      });

    return () => {
      cancelled = true;
    };
  }, [
    ready,
    blockNumber,
    contractRef,
    dataVersion,
    manualTick,
    page,
    pageSize,
    addressFilter,
  ]);

  const refresh = useCallback(() => {
    setManualTick((tick) => tick + 1);
  }, []);

  return { ...state, refresh };
}

export function useBlockDetail(number: number | null): AsyncState<BlockDetail> {
  const { connection, contractRef, dataVersion } = useLab();
  const [state, setState] = useState<AsyncState<BlockDetail>>({
    data: null,
    loading: false,
    error: null,
  });

  useEffect(() => {
    if (number === null || connection !== "online") {
      setState({ data: null, loading: false, error: null });
      return;
    }

    let cancelled = false;
    setState({ data: null, loading: true, error: null });

    fetchBlockDetail(number, contractRef)
      .then((detail) => {
        if (cancelled) return;
        setState({ data: detail, loading: false, error: null });
      })
      .catch((error: unknown) => {
        if (cancelled) return;
        setState({ data: null, loading: false, error: friendlyError(error) });
      });

    return () => {
      cancelled = true;
    };
  }, [number, connection, contractRef, dataVersion]);

  return state;
}

export function useTransactionDetail(hash: string | null): {
  detail: TransactionDetail | null;
  loading: boolean;
  error: string | null;
  trace: ExecutionTrace | null;
  traceLoading: boolean;
  refresh: () => void;
} {
  const { connection, contractRef, dataVersion } = useLab();
  const [detail, setDetail] = useState<TransactionDetail | null>(null);
  const [loading, setLoading] = useState<boolean>(hash !== null);
  const [error, setError] = useState<string | null>(null);
  const [trace, setTrace] = useState<ExecutionTrace | null>(null);
  const [traceLoading, setTraceLoading] = useState(false);
  const traceRequested = useRef<string | null>(null);
  const [manualTick, setManualTick] = useState(0);

  useEffect(() => {
    setDetail(null);
    setTrace(null);
    setTraceLoading(false);
    setError(null);
    traceRequested.current = null;

    if (hash === null) {
      setLoading(false);
      return;
    }

    if (connection !== "online") {
      setLoading(false);
      setError(
        "The local node is offline. Start it with `npm run chain` to load this transaction.",
      );
      return;
    }

    let cancelled = false;
    let timer: number | undefined;
    setLoading(true);

    const load = async (): Promise<void> => {
      try {
        const result = await fetchTransactionDetail(hash, contractRef);
        if (cancelled) return;

        setDetail(result);
        setLoading(false);
        setError(null);

        if (result.status === "pending") {
          timer = window.setTimeout(() => {
            void load();
          }, 1200);
          return;
        }

        if (traceRequested.current !== hash) {
          traceRequested.current = hash;
          setTraceLoading(true);
          const traceResult = await fetchTransactionTrace(hash);
          if (cancelled) return;
          setTrace(traceResult);
          setTraceLoading(false);
        }
      } catch (loadError) {
        if (cancelled) return;
        setError(friendlyError(loadError));
        setLoading(false);
        setTraceLoading(false);
      }
    };

    void load();

    return () => {
      cancelled = true;
      if (timer !== undefined) {
        window.clearTimeout(timer);
      }
    };
  }, [hash, connection, contractRef, dataVersion, manualTick]);

  const refresh = useCallback(() => {
    setManualTick((tick) => tick + 1);
  }, []);

  return { detail, loading, error, trace, traceLoading, refresh };
}
