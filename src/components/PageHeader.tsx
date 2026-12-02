import { Link } from "react-router-dom";
import { ChevronRight, LayoutGrid, Moon, Sun } from "lucide-react";
import { useTheme } from "../lib/theme";

export interface BreadcrumbItem {
  label: string;
  path?: string;
}

interface PageHeaderProps {
  breadcrumbs: BreadcrumbItem[];
  rightSlot?: React.ReactNode;
}

export default function PageHeader({ breadcrumbs, rightSlot }: PageHeaderProps) {
  const { theme, toggleTheme } = useTheme();

  return (
    <header className="flex h-14 shrink-0 items-center justify-between border-b border-slate-200 bg-white px-5 dark:border-slate-800 dark:bg-[#161923]">
      <nav aria-label="Breadcrumb" className="flex items-center gap-2 text-sm">
        <Link
          to="/"
          className="flex items-center gap-2 rounded-lg px-2 py-1 font-semibold text-slate-700 transition-colors hover:bg-slate-100 hover:text-blue-600 dark:text-slate-200 dark:hover:bg-slate-800 dark:hover:text-blue-400"
        >
          <LayoutGrid className="h-4 w-4 text-blue-600 dark:text-blue-400" />
          <span>Workspace</span>
        </Link>

        {breadcrumbs.map((crumb, index) => (
          <div key={`${crumb.label}-${index}`} className="flex items-center gap-2">
            <ChevronRight className="h-4 w-4 text-slate-400" />
            {crumb.path ? (
              <Link
                to={crumb.path}
                className="rounded-md px-1.5 py-0.5 text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-white"
              >
                {crumb.label}
              </Link>
            ) : (
              <span className="font-semibold text-slate-900 dark:text-slate-100">
                {crumb.label}
              </span>
            )}
          </div>
        ))}
      </nav>

      <div className="flex items-center gap-2.5">
        {rightSlot}
        <button
          type="button"
          onClick={toggleTheme}
          aria-label={theme === "dark" ? "라이트 모드로 전환" : "다크 모드로 전환"}
          title={theme === "dark" ? "라이트 모드로 전환" : "다크 모드로 전환"}
          className="flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900 dark:border-slate-700 dark:bg-[#1e2230] dark:text-slate-300 dark:hover:bg-slate-700"
        >
          {theme === "dark" ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
        </button>
      </div>
    </header>
  );
}
