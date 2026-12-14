import { motion, useReducedMotion } from "framer-motion";
import { useEffect, useState } from "react";
import { Outlet, useLocation } from "react-router-dom";

import { RPC_URL } from "../../config/deployment";
import { DemoFlowModal } from "../DemoFlowModal";
import { ConnectionBanner } from "./ConnectionBanner";
import { Sidebar } from "./Sidebar";
import { Topbar } from "./Topbar";

export function AppShell() {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [demoOpen, setDemoOpen] = useState(false);
  const location = useLocation();
  const reduceMotion = useReducedMotion();

  useEffect(() => {
    setMobileOpen(false);
    window.scrollTo({ top: 0, behavior: "auto" });
  }, [location.pathname]);

  return (
    <div className="app-grid min-h-screen bg-canvas">
      <Sidebar
        mobileOpen={mobileOpen}
        onClose={() => setMobileOpen(false)}
      />
      <div className="min-h-screen lg:pl-[264px]">
        <Topbar
          onOpenMenu={() => setMobileOpen(true)}
          onOpenDemo={() => setDemoOpen(true)}
        />
        <ConnectionBanner />

        <main className="mx-auto w-full max-w-[1500px] px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
          <motion.div
            key={location.pathname}
            initial={reduceMotion ? false : { opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
          >
            <Outlet />
          </motion.div>
        </main>

        <footer className="mx-auto flex w-full max-w-[1500px] flex-col gap-2 border-t border-line/70 px-4 py-5 text-[10.5px] text-faint sm:flex-row sm:items-center sm:justify-between sm:px-6 lg:px-8">
          <p>
            EtherSim · Educational Ethereum laboratory. All activity is a local
            Hardhat simulation with no real funds.
          </p>
          <p className="mono text-[10px] text-faint">{RPC_URL}</p>
        </footer>
      </div>

      <DemoFlowModal open={demoOpen} onClose={() => setDemoOpen(false)} />
    </div>
  );
}
