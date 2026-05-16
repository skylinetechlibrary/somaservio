import { useCallback, useEffect, useRef } from "react";

type RunOptions = {
  key?: string;
  cancelPrevious?: boolean;
};

export const useStableAsync = () => {
  const mountedRef = useRef(true);
  const nextRunRef = useRef(0);
  const latestRunByKeyRef = useRef(new Map<string, number>());
  const inFlightRef = useRef(new Set<string>());
  const controllersRef = useRef(new Map<string, AbortController>());

  useEffect(() => {
    return () => {
      mountedRef.current = false;
      controllersRef.current.forEach((controller) => controller.abort());
      controllersRef.current.clear();
      inFlightRef.current.clear();
    };
  }, []);

  const run = useCallback(async <T,>(
    task: (signal: AbortSignal, runId: number) => Promise<T>,
    options: RunOptions = {},
  ): Promise<T | undefined> => {
    const key = options.key || "default";
    if (inFlightRef.current.has(key) && !options.cancelPrevious) return undefined;

    if (options.cancelPrevious) {
      controllersRef.current.get(key)?.abort();
      inFlightRef.current.delete(key);
    }

    const controller = new AbortController();
    const runId = nextRunRef.current + 1;
    nextRunRef.current = runId;
    latestRunByKeyRef.current.set(key, runId);
    controllersRef.current.set(key, controller);
    inFlightRef.current.add(key);

    try {
      const result = await task(controller.signal, runId);
      if (!mountedRef.current || controller.signal.aborted || runId !== latestRunByKeyRef.current.get(key)) return undefined;
      return result;
    } catch (error: any) {
      if (error?.name === "AbortError" || controller.signal.aborted) return undefined;
      throw error;
    } finally {
      if (controllersRef.current.get(key) === controller) {
        controllersRef.current.delete(key);
        inFlightRef.current.delete(key);
      }
    }
  }, []);

  return { run, isMounted: () => mountedRef.current };
};
