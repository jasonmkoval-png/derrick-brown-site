"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { CHANGE_EVENT } from "@/lib/data";

/**
 * A number that goes up when data may have changed: after a save on this
 * page, and when the visitor comes back to the tab (someone may have changed
 * things on another device meanwhile). Use it as a dependency to reload data.
 */
let version = 0;
const listeners = new Set<() => void>();

function subscribe(cb: () => void) {
  listeners.add(cb);
  if (listeners.size === 1) {
    window.addEventListener(CHANGE_EVENT, bump);
    document.addEventListener("visibilitychange", onVisible);
  }
  return () => {
    listeners.delete(cb);
    if (listeners.size === 0) {
      window.removeEventListener(CHANGE_EVENT, bump);
      document.removeEventListener("visibilitychange", onVisible);
    }
  };
}
function bump() {
  version++;
  listeners.forEach((l) => l());
}
function onVisible() {
  if (document.visibilityState === "visible") bump();
}

export function useDataVersion(): number {
  return useSyncExternalStore(
    subscribe,
    () => version,
    () => 0,
  );
}

export type AsyncState<T> = {
  /** Latest loaded value. Kept while reloading, so the screen doesn't flash. */
  data: T | undefined;
  error: Error | undefined;
  /** True until the load for the current `deps` finishes. */
  loading: boolean;
};

/**
 * Run an async loader (e.g. a lib/data call) and re-run it when `deps` change.
 * Ignores results from out-of-date requests.
 */
export function useAsync<T>(load: () => Promise<T>, deps: unknown[]): AsyncState<T> {
  const key = JSON.stringify(deps);
  const [state, setState] = useState<{ key: string | null; data?: T; error?: Error }>({ key: null });

  useEffect(() => {
    let current = true;
    load().then(
      (data) => current && setState({ key, data }),
      (error: unknown) =>
        current && setState((s) => ({ key, data: s.data, error: error instanceof Error ? error : new Error(String(error)) })),
    );
    return () => {
      current = false;
    };
    // `load` is a new function every render; `key` captures what matters.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  return { data: state.data, error: state.key === key ? state.error : undefined, loading: state.key !== key };
}

const noop = () => () => {};
/** False during server rendering and hydration, true in the browser after. */
export function useIsClient(): boolean {
  return useSyncExternalStore(
    noop,
    () => true,
    () => false,
  );
}
