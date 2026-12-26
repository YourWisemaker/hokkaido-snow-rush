import { useSyncExternalStore } from 'react';

export interface Store<T> { get(): T; set(patch: Partial<T>): void; subscribe(fn: () => void): () => void }

export function createStore<T extends object>(initial: T): Store<T> {
  let state = initial;
  const subs = new Set<() => void>();
  return {
    get: () => state,
    set(patch) { state = { ...state, ...patch }; subs.forEach((f) => f()); },
    subscribe(fn) { subs.add(fn); return () => { subs.delete(fn); }; },
  };
}
/** The selector must return a primitive or a stable reference. */
export const useStore = <T extends object, U>(store: Store<T>, select: (s: T) => U): U =>
  useSyncExternalStore(store.subscribe, () => select(store.get()));
