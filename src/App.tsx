import { BrowserRouter as Router, Navigate, Route, Routes } from "react-router-dom";
import { Toaster } from "react-hot-toast";
import Dashboard from "./pages/Dashboard";
import { ALL_PLUGINS } from "./lib/pluginRegistry";
import { ThemeProvider } from "./lib/theme";
import { GlobalErrorBoundary } from "./components/GlobalErrorBoundary";
import { useMouseNavigation } from "./hooks/useMouseNavigation";

function AppRoutes() {
  useMouseNavigation();

  return (
    <Routes>
      <Route path="/" element={<Dashboard />} />
      {ALL_PLUGINS.map((plugin) => {
        const PluginComponent = plugin.component;
        return (
          <Route
            key={plugin.id}
            path={plugin.path}
            element={<PluginComponent />}
          />
        );
      })}
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}

export function App() {
  return (
    <ThemeProvider>
      <Router>
        <div className="flex h-screen w-screen flex-col overflow-hidden bg-slate-50 text-slate-900 transition-colors duration-200 dark:bg-[#11131c] dark:text-slate-100">
          <GlobalErrorBoundary>
            <Toaster
              position="bottom-right"
              toastOptions={{
                className:
                  "!border !border-slate-200 !bg-white !text-slate-900 dark:!border-slate-800 dark:!bg-[#1a1d27] dark:!text-slate-100",
              }}
            />
            <AppRoutes />
          </GlobalErrorBoundary>
        </div>
      </Router>
    </ThemeProvider>
  );
}

export default App;
