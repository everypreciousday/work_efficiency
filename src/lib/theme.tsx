import { createContext, useContext, useEffect, useState } from "react";
import { getAppSettings, saveAppSettings, type StoredColorScheme } from "./store";

type ResolvedTheme = "light" | "dark";

interface ThemeContextType {
  /** Effective rendered theme (always 'light' or 'dark') */
  theme: ResolvedTheme;
  /** Stored user override; null means following OS system preference */
  override: StoredColorScheme;
  /** Toggle to the opposite of the currently rendered theme; reverts to system when matching OS */
  toggleTheme: () => void;
}

const STORAGE_KEY = "color-scheme";
const ThemeContext = createContext<ThemeContextType | undefined>(undefined);

function getSystemTheme(): ResolvedTheme {
  if (typeof window === "undefined" || !window.matchMedia) return "light";
  return window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
}

function readLocalOverride(): StoredColorScheme {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    return saved === "light" || saved === "dark" ? saved : null;
  } catch {
    return null;
  }
}

function syncDocumentTheme(override: StoredColorScheme, resolved: ResolvedTheme) {
  if (typeof document === "undefined") return;
  const meta = document.querySelector<HTMLMetaElement>('meta[name="color-scheme"]');
  if (meta) {
    meta.content = override ?? "light dark";
  }
  document.documentElement.classList.toggle("dark", resolved === "dark");
}

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const [override, setOverride] = useState<StoredColorScheme>(() => readLocalOverride());
  const [systemTheme, setSystemTheme] = useState<ResolvedTheme>(() => getSystemTheme());

  const resolvedTheme: ResolvedTheme = override ?? systemTheme;

  // Hydrate from Tauri store once on mount
  useEffect(() => {
    let active = true;
    getAppSettings()
      .then((settings) => {
        if (!active) return;
        const stored = settings.colorScheme;
        if (stored === "light" || stored === "dark" || stored === null) {
          setOverride(stored);
          try {
            if (stored) localStorage.setItem(STORAGE_KEY, stored);
            else localStorage.removeItem(STORAGE_KEY);
          } catch {
            // Ignore localStorage failures
          }
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  // Track OS color scheme changes without retroactively removing an explicit user override
  useEffect(() => {
    if (typeof window === "undefined" || !window.matchMedia) return;
    const mql = window.matchMedia("(prefers-color-scheme: dark)");
    const handleChange = (e: MediaQueryListEvent) => {
      setSystemTheme(e.matches ? "dark" : "light");
    };
    mql.addEventListener("change", handleChange);
    return () => mql.removeEventListener("change", handleChange);
  }, []);

  // Keep cross-window / cross-tab storage in sync
  useEffect(() => {
    const handleStorage = (e: StorageEvent) => {
      if (e.key === STORAGE_KEY) {
        const val = e.newValue;
        setOverride(val === "light" || val === "dark" ? val : null);
      }
    };
    window.addEventListener("storage", handleStorage);
    return () => window.removeEventListener("storage", handleStorage);
  }, []);

  // Reflect current scheme to <meta name="color-scheme"> and Tailwind `.dark` class
  useEffect(() => {
    syncDocumentTheme(override, resolvedTheme);
  }, [override, resolvedTheme]);

  const toggleTheme = () => {
    const target: ResolvedTheme = resolvedTheme === "dark" ? "light" : "dark";
    const currentSystem = getSystemTheme();
    // If target matches OS system preference, remove the stored override so the app follows OS again
    const nextOverride: StoredColorScheme = target === currentSystem ? null : target;

    setOverride(nextOverride);
    try {
      if (nextOverride) {
        localStorage.setItem(STORAGE_KEY, nextOverride);
      } else {
        localStorage.removeItem(STORAGE_KEY);
      }
    } catch {
      // Ignore storage write errors
    }

    saveAppSettings({ colorScheme: nextOverride }).catch(() => {});
  };

  return (
    <ThemeContext.Provider value={{ theme: resolvedTheme, override, toggleTheme }}>
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme() {
  const ctx = useContext(ThemeContext);
  if (!ctx) {
    throw new Error("useTheme must be used within a ThemeProvider");
  }
  return ctx;
}
