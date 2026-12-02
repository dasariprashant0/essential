import { useSyncExternalStore } from 'react';

const subscribe = () => () => {};

// `useSyncExternalStore` returns the server snapshot during static rendering and the client snapshot after hydration.
export function useClientOnlyValue<S, C>(server: S, client: C): S | C {
  return useSyncExternalStore<S | C>(subscribe, () => client, () => server);
}
