import {
  ArrowLeft,
  Blocks,
  Compass,
  FlaskConical,
  LayoutDashboard,
} from "lucide-react";

import { Badge } from "../components/ui/Badge";
import { ButtonLink } from "../components/ui/Button";

export function NotFound() {
  return (
    <div className="flex min-h-[60vh] items-center justify-center py-8">
      <div className="w-full max-w-2xl">
        <div className="panel lab-grid relative overflow-hidden px-6 py-10 text-center sm:px-10 sm:py-14">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl border border-accent/20 bg-accent-soft text-accent">
            <Compass className="h-7 w-7" />
          </div>
          <Badge tone="accent" className="mt-5">
            404 · Route not found
          </Badge>
          <h1 className="mt-3 text-[28px] font-semibold tracking-[-0.035em] text-ink sm:text-[34px]">
            This block does not exist.
          </h1>
          <p className="mx-auto mt-2 max-w-md text-[13px] leading-relaxed text-muted">
            The page you requested is not part of EtherSim. The local chain is
            still running — head back to a workspace that is wired to it.
          </p>

          <div className="mt-6 flex flex-wrap items-center justify-center gap-2">
            <ButtonLink
              to="/"
              variant="primary"
              size="md"
              leftIcon={<LayoutDashboard className="h-4 w-4" />}
            >
              Dashboard
            </ButtonLink>
            <ButtonLink
              to="/simulator"
              variant="secondary"
              size="md"
              leftIcon={<FlaskConical className="h-4 w-4" />}
            >
              Simulator
            </ButtonLink>
            <ButtonLink
              to="/explorer"
              variant="secondary"
              size="md"
              leftIcon={<Blocks className="h-4 w-4" />}
            >
              Explorer
            </ButtonLink>
          </div>

          <div className="mt-8 border-t border-line pt-4">
            <p className="text-[10.5px] leading-relaxed text-faint">
              If a transaction link brought you here, the hash may belong to a
              previous local node process.{" "}
              <span className="text-muted">
                Resetting or restarting the chain clears its history.
              </span>
            </p>
            <ButtonLink
              to="/settings"
              variant="ghost"
              size="sm"
              className="mt-2"
              leftIcon={<ArrowLeft className="h-3.5 w-3.5" />}
            >
              Open settings and deployment controls
            </ButtonLink>
          </div>
        </div>
      </div>
    </div>
  );
}
