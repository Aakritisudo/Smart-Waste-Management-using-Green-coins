'use client';
import { createContext, useContext, useRef } from 'react';
import { createStore, useStore } from 'zustand';

// Per-request store (recommended zustand pattern for Next.js App Router):
// a module-level singleton would be shared between users during server rendering.
const createCitizenStore = coins => createStore(set => ({
  coins,                                  // Green Coins balance, shared by every tab
  tab: 'earn',                            // active dashboard tab
  setCoins: coins => set({ coins }),
  setTab: tab => set({ tab }),
}));

const CitizenStoreContext = createContext(null);

export function CitizenStoreProvider({ initialCoins, children }) {
  const ref = useRef(null);
  if (!ref.current) ref.current = createCitizenStore(initialCoins);
  return <CitizenStoreContext.Provider value={ref.current}>{children}</CitizenStoreContext.Provider>;
}

export function useCitizenStore(selector) {
  const store = useContext(CitizenStoreContext);
  if (!store) throw new Error('useCitizenStore must be used inside <CitizenStoreProvider>');
  return useStore(store, selector);
}
