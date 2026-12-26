import { useSyncExternalStore } from "react";

/**
 * Tiny persistent store backed by localStorage.
 * Every page reads and writes student data through these stores, so they can be
 * swapped for Lovable Cloud tables later without touching the UI.
 * The server snapshot is `undefined`, so pages show a skeleton until the browser hydrates.
 */
export interface PersistentStore<T> {
  get: () => T;
  set: (updater: (prev: T) => T) => void;
  reset: () => void;
  /** Switches between the guest cache and one signed-in account's private cache. */
  setScope: (userId: string | null) => void;
  subscribe: (listener: () => void) => () => void;
}

/**
 * Makes saved data (browser copy or account row) safe to use: a list store always holds a
 * list of records, an object store always has every default field. Empty, null or
 * wrongly-shaped data falls back to the defaults instead of crashing a page.
 */
export function normalizeStored<T>(value: unknown, fallback: () => T): T {
  const base = fallback();
  if (Array.isArray(base)) {
    if (!Array.isArray(value)) return base;
    return value.filter((x) => x !== null && typeof x === "object") as T;
  }
  if (base !== null && typeof base === "object") {
    if (value === null || typeof value !== "object" || Array.isArray(value)) return base;
    const merged: Record<string, unknown> = { ...(base as Record<string, unknown>) };
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      const d = merged[k];
      if (v === null || v === undefined) continue;
      if (d !== undefined && d !== null && typeof d !== typeof v) continue;
      merged[k] = v;
    }
    return merged as T;
  }
  return value === null || value === undefined ? base : (value as T);
}

/** String lists need their own normalizer: record-list normalization would discard every string. */
export function normalizeStringList(value: unknown): string[] {
  return Array.isArray(value) ? value.filter((item): item is string => typeof item === "string") : [];
}

const STORAGE_PREFIX = "revisewise:v1:";
const failedWrites = new Set<symbol>();
const healthListeners = new Set<() => void>();
function reportWrite(id: symbol, ok: boolean) {
  const previous = failedWrites.size;
  if (ok) failedWrites.delete(id);
  else failedWrites.add(id);
  if (previous !== failedWrites.size) healthListeners.forEach(fn => fn());
}
function listenStorage(listener: () => void) {
  healthListeners.add(listener);
  return () => { healthListeners.delete(listener); };
}
export function useStorageWarning() {
  return useSyncExternalStore(listenStorage, () => failedWrites.size > 0, () => false);
}
export function hasStorageWarning() { return failedWrites.size > 0; }
const registry: PersistentStore<unknown>[] = [];

interface StoreOptions {
  /** Set for string[] stores such as question history and completed mission days. */
  stringList?: boolean;
}

export function createPersistentStore<T>(
  key: string,
  seed: () => T,
  options: StoreOptions = {},
): PersistentStore<T> {
  const writeId = Symbol(key);
  let scope: string | null = null;
  let state: T | undefined;
  const listeners = new Set<() => void>();
  const emit = () => listeners.forEach((l) => l());
  const storageKey = () => `${STORAGE_PREFIX}${scope ? `user:${scope}:` : ""}${key}`;
  const normalize = (value: unknown): T =>
    options.stringList ? (normalizeStringList(value) as unknown as T) : normalizeStored<T>(value, seed);

  const get = () => {
    if (state !== undefined) return state;
    try {
      const raw = window.localStorage.getItem(storageKey());
      state = raw ? normalize(JSON.parse(raw)) : seed();
    } catch {
      state = seed();
    }
    return state as T;
  };

  const store: PersistentStore<T> = {
    get,
    set(updater) {
      state = normalize(updater(get()));
      try {
        window.localStorage.setItem(storageKey(), JSON.stringify(state));
      } catch {
        reportWrite(writeId, false);
        emit();
        return;
      }
      reportWrite(writeId, true);
      emit();
    },
    reset() {
      try {
        window.localStorage.removeItem(storageKey());
        reportWrite(writeId, true);
      } catch {
        reportWrite(writeId, false);
      }
      state = undefined;
      emit();
    },
    setScope(userId) {
      if (scope === userId) return;
      reportWrite(writeId, true);
      scope = userId;
      // Never carry the previous account's in-memory state into the new scope.
      state = undefined;
      emit();
    },
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
  };
  registry.push(store as PersistentStore<unknown>);
  return store;
}

const serverSnapshot = () => undefined;

export function useStore<T>(store: PersistentStore<T>): T | undefined {
  return useSyncExternalStore(store.subscribe, store.get, serverSnapshot);
}

export function setAllStoresScope(userId: string | null) {
  registry.forEach((store) => store.setScope(userId));
}

export function resetAllStores() {
  registry.forEach((s) => s.reset());
}

let cachedToday: Date | undefined;
let cachedTodayKey = "";
const getToday = () => {
  const now = new Date();
  const key = now.toDateString();
  if (key !== cachedTodayKey) {
    cachedTodayKey = key;
    cachedToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  }
  return cachedToday as Date;
};
function subscribeDay(listener: () => void) {
  let timer: ReturnType<typeof setTimeout>;
  const refresh = () => {
    clearTimeout(timer);
    const now = new Date();
    const next = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
    timer = setTimeout(refresh, next.getTime() - now.getTime() + 100);
    listener();
  };
  refresh();
  document.addEventListener("visibilitychange", refresh);
  window.addEventListener("focus", refresh);
  return () => {
    clearTimeout(timer);
    document.removeEventListener("visibilitychange", refresh);
    window.removeEventListener("focus", refresh);
  };
}

/** Today's date in the student's timezone; undefined during server render. */
export function useToday(): Date | undefined {
  return useSyncExternalStore(subscribeDay, getToday, serverSnapshot);
}
