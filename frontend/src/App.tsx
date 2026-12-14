import { BrowserRouter, Route, Routes } from "react-router-dom";

import { AppShell } from "./components/layout/AppShell";
import { LabProvider } from "./context/LabContext";
import { ThemeProvider } from "./context/ThemeContext";
import { ToastProvider } from "./context/ToastContext";
import { Dashboard } from "./pages/Dashboard";
import { Explorer } from "./pages/Explorer";
import { Learn } from "./pages/Learn";
import { NotFound } from "./pages/NotFound";
import { Settings } from "./pages/Settings";
import { Simulator } from "./pages/Simulator";
import { SolidityExplorer } from "./pages/SolidityExplorer";
import { Visualizer } from "./pages/Visualizer";

export function App() {
  return (
    <ThemeProvider>
      <ToastProvider>
        <BrowserRouter>
          <LabProvider>
            <Routes>
              <Route element={<AppShell />}>
                <Route index element={<Dashboard />} />
                <Route path="simulator" element={<Simulator />} />
                <Route path="visualizer" element={<Visualizer />} />
                <Route path="solidity" element={<SolidityExplorer />} />
                <Route path="explorer" element={<Explorer />} />
                <Route path="learn" element={<Learn />} />
                <Route path="settings" element={<Settings />} />
                <Route path="*" element={<NotFound />} />
              </Route>
            </Routes>
          </LabProvider>
        </BrowserRouter>
      </ToastProvider>
    </ThemeProvider>
  );
}
