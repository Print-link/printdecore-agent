import { create } from 'zustand';
import type { SetupStep } from '../hooks/useShopSetup';

/**
 * Which tips of the getting-started guide a user has closed. Which step the
 * guide is on comes from the shop's real data (useShopSetup), not from here.
 *
 * Kept per user, under a key that logout keeps (it clears the rest of
 * localStorage), so a tip never comes back for someone who closed it: not on
 * refresh, not after signing out and in.
 *   pd-guide-done:<user>          skipped the whole guide, or finished it before it had steps
 *   pd-guide-done:<user>:<step>   closed or followed that step's tip
 */
export const WALKTHROUGH_DONE_PREFIX = 'pd-guide-done:';
const LEGACY_KEY = 'walkthrough-storage';

const read = (key: string) => {
  try {
    return localStorage.getItem(key) === '1';
  } catch {
    return false;
  }
};

const write = (key: string) => {
  try {
    localStorage.setItem(key, '1');
  } catch {
    // storage unavailable; the tip stays closed for this visit
  }
};

/** Before this was per user it lived here, for whoever used this browser */
const finishedLegacy = () => {
  try {
    return JSON.parse(localStorage.getItem(LEGACY_KEY) || 'null')?.state?.hasSeenWalkthrough === true;
  } catch {
    return false;
  }
};

interface WalkthroughStore {
  /** Closed during this visit, by storage key */
  closed: Record<string, true>;
  isClosed: (userId: string, step: SetupStep) => boolean;
  /** This step's tip is done with; the next step still gets its own */
  closeStep: (userId: string, step: SetupStep) => void;
  /** No more tips at all */
  skipGuide: (userId: string) => void;
}

export const useWalkthroughStore = create<WalkthroughStore>()((set, get) => {
  const close = (key: string) => {
    write(key);
    set((s) => ({ closed: { ...s.closed, [key]: true } }));
  };
  return {
    closed: {},
    isClosed: (userId, step) => {
      const all = `${WALKTHROUGH_DONE_PREFIX}${userId}`;
      const { closed } = get();
      if (closed[all] || closed[`${all}:${step}`] || read(all) || read(`${all}:${step}`)) return true;
      if (!finishedLegacy()) return false;
      write(all); // under the key logout keeps
      return true;
    },
    closeStep: (userId, step) => close(`${WALKTHROUGH_DONE_PREFIX}${userId}:${step}`),
    skipGuide: (userId) => close(`${WALKTHROUGH_DONE_PREFIX}${userId}`),
  };
});
