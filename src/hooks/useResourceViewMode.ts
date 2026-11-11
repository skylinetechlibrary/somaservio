import { useCallback, useEffect, useState } from "react";

export type ResourceViewMode = "grid" | "list";

const KEY = "soma:portal-resource-view";
const EVENT = "soma:portal-resource-view";

const read = (): ResourceViewMode => {
  try {
    return localStorage.getItem(KEY) === "list" ? "list" : "grid";
  } catch {
    return "grid";
  }
};

/**
 * Grid (Library cards) or list display for teacher and learner portal
 * resources. Remembered on this device and shared by every portal page.
 */
export function useResourceViewMode() {
  const [mode, setModeState] = useState<ResourceViewMode>(read);

  useEffect(() => {
    const sync = () => setModeState(read());
    window.addEventListener(EVENT, sync);
    window.addEventListener("storage", sync);
    return () => {
      window.removeEventListener(EVENT, sync);
      window.removeEventListener("storage", sync);
    };
  }, []);

  const setMode = useCallback((next: ResourceViewMode) => {
    try { localStorage.setItem(KEY, next); } catch { /* private mode */ }
    setModeState(next);
    window.dispatchEvent(new Event(EVENT));
  }, []);

  return [mode, setMode] as const;
}
