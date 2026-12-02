import React, { useEffect, useState } from "react";
import { ErrorBoundary, type FallbackProps } from "react-error-boundary";
import { AlertTriangle, Check, Copy, Home, RefreshCw } from "lucide-react";
import { error as logError } from "@tauri-apps/plugin-log";
import { invoke } from "@tauri-apps/api/core";
import { writeText } from "@tauri-apps/plugin-clipboard-manager";
import { isTauriRuntime } from "../lib/platform";

interface AppEnvInfo {
  platform: string;
  dataDir: string;
  logDir: string;
}

function normalizeError(err: unknown): { message: string; stack?: string } {
  if (err instanceof Error) {
    return { message: err.message, stack: err.stack };
  }
  return { message: String(err) };
}

function ErrorFallback({ error, resetErrorBoundary }: FallbackProps) {
  const { message, stack } = normalizeError(error);
  const [envInfo, setEnvInfo] = useState<AppEnvInfo | null>(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!isTauriRuntime()) return;
    invoke<AppEnvInfo>("get_app_environment")
      .then(setEnvInfo)
      .catch(() => {});
  }, []);

  const handleCopyReport = async () => {
    const report = [
      "## Work Efficiency App Crash Report",
      `- Route: ${window.location.pathname}`,
      `- Platform: ${envInfo?.platform ?? navigator.platform}`,
      envInfo ? `- Log Directory: ${envInfo.logDir}` : null,
      `- Error: ${message}`,
      stack ? `\n### Stack Trace\n\`\`\`\n${stack}\n\`\`\`` : null,
    ]
      .filter(Boolean)
      .join("\n");

    try {
      if (isTauriRuntime()) {
        await writeText(report);
      } else {
        await navigator.clipboard.writeText(report);
      }
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Ignore clipboard failure
    }
  };

  return (
    <div className="flex h-full flex-col overflow-auto bg-slate-50 p-8 text-slate-900 dark:bg-[#11131c] dark:text-slate-100">
      <div className="mx-auto w-full max-w-4xl">
        <div className="mb-5 flex items-center gap-3 text-red-600 dark:text-red-400">
          <AlertTriangle className="h-9 w-9 shrink-0" />
          <h1 className="text-2xl font-black tracking-tight">System Crashed</h1>
        </div>

        <p className="mb-6 text-base leading-relaxed font-medium text-slate-700 dark:text-slate-300">
          플러그인이나 화면 렌더링 중 예기치 않은 오류가 발생했습니다.
          <br />
          오류 상세 내역이 로컬 로그 파일에 기록되었습니다. 아래 에러 리포트를 복사해
          AI(Antigravity)에게 트러블슈팅을 요청해주세요.
        </p>

        {envInfo && (
          <div className="mb-4 rounded-xl border border-slate-200 bg-white px-4 py-3 text-xs text-slate-600 dark:border-slate-800 dark:bg-[#1a1d27] dark:text-slate-400">
            <span className="font-semibold text-slate-700 dark:text-slate-200">
              로그 저장 위치 ({envInfo.platform}):
            </span>{" "}
            <code className="break-all font-mono">{envInfo.logDir}</code>
          </div>
        )}

        <div className="mb-6 rounded-xl border-2 border-red-200 bg-white p-6 shadow-sm dark:border-red-900/50 dark:bg-[#1a1d27]">
          <div className="mb-4 flex items-center justify-between border-b border-red-100 pb-2.5 dark:border-red-900/30">
            <h2 className="text-base font-bold text-red-600 dark:text-red-400">
              Error Details
            </h2>
            <button
              type="button"
              onClick={handleCopyReport}
              className="flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
            >
              {copied ? (
                <>
                  <Check className="h-3.5 w-3.5 text-emerald-500" />
                  <span>복사됨</span>
                </>
              ) : (
                <>
                  <Copy className="h-3.5 w-3.5" />
                  <span>AI 트러블슈팅용 리포트 복사</span>
                </>
              )}
            </button>
          </div>

          <pre className="mb-4 break-all whitespace-pre-wrap font-mono text-sm text-slate-800 dark:text-slate-200">
            {message}
          </pre>

          {stack && (
            <div className="mt-4 border-t border-slate-200 pt-4 dark:border-slate-800">
              <h3 className="mb-2 text-xs font-bold tracking-wider text-slate-500 uppercase">
                Stack Trace
              </h3>
              <pre className="max-h-64 overflow-auto whitespace-pre-wrap font-mono text-xs text-slate-600 dark:text-slate-400">
                {stack}
              </pre>
            </div>
          )}
        </div>

        <div className="flex flex-wrap gap-3">
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="flex items-center gap-2 rounded-lg bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-blue-700"
          >
            <RefreshCw className="h-4 w-4" />
            <span>현재 화면 새로고침</span>
          </button>
          <button
            type="button"
            onClick={() => {
              resetErrorBoundary();
              window.location.href = "/";
            }}
            className="flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-5 py-2.5 text-sm font-semibold text-slate-700 shadow-sm transition-colors hover:bg-slate-50 dark:border-slate-700 dark:bg-[#1a1d27] dark:text-slate-200 dark:hover:bg-slate-800"
          >
            <Home className="h-4 w-4" />
            <span>워크스페이스로 돌아가기</span>
          </button>
        </div>
      </div>
    </div>
  );
}

export function GlobalErrorBoundary({ children }: { children: React.ReactNode }) {
  const handleError = (error: unknown, info: React.ErrorInfo) => {
    const { message, stack } = normalizeError(error);
    const formatted = `[React GlobalErrorBoundary] route=${window.location.pathname} | message=${message}\nStack: ${stack ?? "N/A"}\nComponentStack: ${info.componentStack ?? "N/A"}`;

    console.error(formatted);
    if (isTauriRuntime()) {
      logError(formatted).catch((logErr) => {
        console.error("Failed to write error log via tauri-plugin-log:", logErr);
      });
    }
  };

  return (
    <ErrorBoundary FallbackComponent={ErrorFallback} onError={handleError}>
      {children}
    </ErrorBoundary>
  );
}
