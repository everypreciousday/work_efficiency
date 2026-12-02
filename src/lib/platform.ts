/**
 * Cross-platform runtime helpers (Windows & macOS).
 * Avoids any OS-specific assumptions in frontend logic.
 */

export function isTauriRuntime(): boolean {
  return typeof window !== "undefined" && "__TAURI_INTERNALS__" in window;
}

export function isMacOS(): boolean {
  if (typeof navigator === "undefined") return false;
  const nav = navigator as Navigator & { userAgentData?: { platform?: string } };
  const platform = nav.userAgentData?.platform || navigator.platform || navigator.userAgent;
  return /mac/i.test(platform);
}

export function getModKeyLabel(): string {
  return isMacOS() ? "⌘" : "Ctrl";
}

export function isModKeyPressed(event: KeyboardEvent | React.KeyboardEvent): boolean {
  return isMacOS() ? event.metaKey : event.ctrlKey;
}
