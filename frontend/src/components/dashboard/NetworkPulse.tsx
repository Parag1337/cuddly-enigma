import { Boxes, ChevronRight, Fuel } from "lucide-react";
import { Link } from "react-router-dom";

import { useRecentBlocks } from "../../hooks/useLabData";
import type { BlockSummary } from "../../types";
import {
  formatGas,
  formatRelativeTime,
  formatTimestamp,
  shortHash,
} from "../../utils/format";
import { Badge } from "../ui/Badge";
import { Card, CardBody, CardHeader } from "../ui/Card";
import { DataError, EmptyState, SkeletonRows } from "../ui/States";

function gasPercent(block: BlockSummary): number {
  if (block.gasLimit === 0n) return 0;
  return Math.min(
    100,
    Number((block.gasUsed * 10_000n) / block.gasLimit) / 100,
  );
}

function averageBlockTime(blocks: BlockSummary[]): number | null {
  if (blocks.length < 2) return null;
  const newest = blocks[0];
  const oldest = blocks[blocks.length - 1];
  const count = blocks.length - 1;
  const seconds = newest.timestamp - oldest.timestamp;
  if (seconds <= 0) return null;
  return seconds / count;
}

function BlockRow({ block, latest }: { block: BlockSummary; latest: number }) {
  const fill = gasPercent(block);
  return (
    <Link
      to={`/explorer?block=${block.number}`}
      className="group flex items-center gap-3 border-t border-line/70 px-5 py-2.5 transition-colors first:border-t-0 hover:bg-elevated/40"
      title={`Open block #${block.number} in the explorer`}
    >
      <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-line bg-inset text-[10px] font-semibold tabular text-muted">
        {block.number}
      </span>
      <div className="min-w-0 flex-1">
        <div className="flex items-center justify-between gap-2">
          <span className="mono truncate text-[10.5px] text-muted group-hover:text-ink">
            {shortHash(block.hash)}
          </span>
          <span className="mono shrink-0 text-[10px] tabular text-faint">
            {block.transactionCount}{" "}
            {block.transactionCount === 1 ? "tx" : "txs"}
          </span>
        </div>
        <div className="mt-1.5 flex items-center gap-2">
          <div className="h-1 flex-1 overflow-hidden rounded-full bg-elevated">
            <div
              className="h-full rounded-full bg-accent/70"
              style={{ width: `${Math.max(fill, 1.5)}%` }}
            />
          </div>
          <span
            className="mono w-[74px] shrink-0 text-right text-[9.5px] text-faint"
            title={`${formatGas(block.gasUsed)} of ${formatGas(block.gasLimit)} gas used`}
          >
            {formatGas(block.gasUsed)} gas
          </span>
        </div>
      </div>
      <div className="hidden w-[62px] shrink-0 text-right sm:block">
        <p className="text-[10px] text-muted">
          {latest - block.number === 0
            ? "latest"
            : formatRelativeTime(block.timestamp)}
        </p>
        <p className="mono text-[9px] text-faint">
          {formatTimestamp(block.timestamp)}
        </p>
      </div>
      <ChevronRight
        className="h-3.5 w-3.5 shrink-0 text-faint opacity-0 transition-opacity group-hover:opacity-100"
        aria-hidden="true"
      />
    </Link>
  );
}

export function NetworkPulse() {
  const { data, loading, error, refresh } = useRecentBlocks(7);

  const avgTime = data ? averageBlockTime(data) : null;
  const latest = data?.[0]?.number ?? 0;
  const blocks = data ?? [];

  return (
    <Card>
      <CardHeader
        title="Chain pulse"
        eyebrow="Live blocks"
        description="The newest blocks mined by your local Hardhat node, with real gas usage."
        icon={<Boxes className="h-4 w-4" />}
        action={
          <Badge tone="success" dot>
            Automine
          </Badge>
        }
      />
      <CardBody className="px-0 pb-0">
        {error ? (
          <div className="px-5 pb-4">
            <DataError message={error} onRetry={refresh} />
          </div>
        ) : loading ? (
          <div className="px-5 pb-4">
            <SkeletonRows rows={4} />
          </div>
        ) : blocks.length === 0 ? (
          <EmptyState
            compact
            icon={Boxes}
            title="No blocks yet"
            description="Blocks will appear here as soon as the node produces one."
          />
        ) : (
          <>
            <div className="border-y border-line bg-inset/60">
              {blocks.map((block) => (
                <BlockRow key={block.number} block={block} latest={latest} />
              ))}
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2 px-5 py-3 text-[10.5px] text-faint">
              <span className="inline-flex items-center gap-1.5">
                <Fuel className="h-3 w-3" aria-hidden="true" />
                {avgTime !== null
                  ? `Avg ${avgTime.toFixed(avgTime < 10 ? 1 : 0)}s between recent blocks`
                  : "Automine produces a block per transaction"}
              </span>
              <Link
                to="/explorer"
                className="inline-flex items-center gap-1 font-medium text-accent transition-colors hover:text-accent-strong"
              >
                Open explorer
                <ChevronRight className="h-3 w-3" aria-hidden="true" />
              </Link>
            </div>
          </>
        )}
      </CardBody>
    </Card>
  );
}
