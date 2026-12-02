import { useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { isMacOS } from "../lib/platform";

/**
 * Enables reliable Mouse Back/Forward (side buttons 3 & 4) and OS-standard
 * Back/Forward keyboard shortcuts across both Windows (WebView2) and macOS (WKWebView).
 *
 * Uses a short `popstate` check so WebViews that already handle mouse side buttons
 * natively will never navigate twice, while WebViews that ignore side buttons
 * (common on macOS WKWebView) fall back smoothly to React Router history navigation.
 */
export function useMouseNavigation() {
  const navigate = useNavigate();

  useEffect(() => {
    let lastPopStateAt = 0;

    const onPopState = () => {
      lastPopStateAt = performance.now();
    };

    const navigateIfNotHandledNatively = (delta: -1 | 1) => {
      const triggeredAt = performance.now();
      window.setTimeout(() => {
        if (lastPopStateAt >= triggeredAt - 5) {
          return;
        }
        if (delta === -1) {
          const historyIdx =
            typeof window.history.state?.idx === "number"
              ? window.history.state.idx
              : null;
          if (historyIdx !== null && historyIdx <= 0) {
            return;
          }
        }
        navigate(delta);
      }, 30);
    };

    const onMouseUp = (e: MouseEvent) => {
      if (e.button === 3) {
        navigateIfNotHandledNatively(-1);
      } else if (e.button === 4) {
        navigateIfNotHandledNatively(1);
      }
    };

    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isEditable =
        target instanceof HTMLInputElement ||
        target instanceof HTMLTextAreaElement ||
        target?.isContentEditable;

      if (isMacOS()) {
        if (e.metaKey && !e.altKey && !e.ctrlKey && !e.shiftKey) {
          if (e.key === "[") {
            e.preventDefault();
            const historyIdx =
              typeof window.history.state?.idx === "number"
                ? window.history.state.idx
                : null;
            if (historyIdx === null || historyIdx > 0) {
              navigate(-1);
            }
          } else if (e.key === "]") {
            e.preventDefault();
            navigate(1);
          }
        }
      } else if (!isEditable && e.altKey && !e.metaKey && !e.ctrlKey && !e.shiftKey) {
        if (e.key === "ArrowLeft") {
          navigateIfNotHandledNatively(-1);
        } else if (e.key === "ArrowRight") {
          navigateIfNotHandledNatively(1);
        }
      }
    };

    window.addEventListener("popstate", onPopState);
    window.addEventListener("mouseup", onMouseUp);
    window.addEventListener("keydown", onKeyDown);

    return () => {
      window.removeEventListener("popstate", onPopState);
      window.removeEventListener("mouseup", onMouseUp);
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [navigate]);
}
