import { create } from 'zustand';

export type WalkthroughStep =
  | 'welcome'
  | 'sidebar-branches'
  | 'branches-create'
  | 'create-branch-form'
  | 'completed';

interface WalkthroughState {
  currentStep: WalkthroughStep | null;
  isActive: boolean;
  /** Whose guide is showing */
  userId: string | null;
}

interface WalkthroughActions {
  /** Shows the guide to this user unless they already skipped or finished it */
  startWalkthrough: (userId: string) => void;
  nextStep: () => void;
  skipWalkthrough: () => void;
  /** The user did what the guide is for (e.g. created a branch): never show it again */
  completeWalkthrough: (userId?: string) => void;
  setStep: (step: WalkthroughStep) => void;
  resetWalkthrough: () => void;
}

const STEPS: WalkthroughStep[] = [
  'welcome',
  'sidebar-branches',
  'branches-create',
  'create-branch-form',
  'completed'
];

/**
 * Done-ness is kept per user, under a key that logout keeps (it clears the
 * rest of localStorage), so the guide never comes back for someone who
 * skipped or finished it: not on refresh, not after signing out and in.
 */
export const WALKTHROUGH_DONE_PREFIX = 'pd-guide-done:';
const LEGACY_KEY = 'walkthrough-storage';

const doneKey = (userId: string) => `${WALKTHROUGH_DONE_PREFIX}${userId}`;

export function hasFinishedWalkthrough(userId: string): boolean {
  try {
    if (localStorage.getItem(doneKey(userId)) === '1') return true;
    // Before this was per user it lived here, for whoever used this browser
    const legacy = JSON.parse(localStorage.getItem(LEGACY_KEY) || 'null');
    if (legacy?.state?.hasSeenWalkthrough === true) {
      markFinished(userId);
      return true;
    }
  } catch {
    // unreadable storage: fall through and show the guide
  }
  return false;
}

function markFinished(userId: string | null) {
  if (!userId) return;
  try {
    localStorage.setItem(doneKey(userId), '1');
  } catch {
    // storage unavailable; the guide stays closed for this visit
  }
}

export const useWalkthroughStore = create<WalkthroughState & WalkthroughActions>()((set, get) => ({
  currentStep: null,
  isActive: false,
  userId: null,

  startWalkthrough: (userId: string) => {
    const state = get();
    // Already running for this user (layout re-renders call this again)
    if (state.userId === userId && state.isActive) return;
    if (hasFinishedWalkthrough(userId)) {
      set({ userId, currentStep: null, isActive: false });
      return;
    }
    set({ userId, currentStep: 'welcome', isActive: true });
  },

  nextStep: () => {
    const { currentStep, userId } = get();
    if (!currentStep) return;

    const currentIndex = STEPS.indexOf(currentStep);
    if (currentIndex < STEPS.length - 1) {
      const nextStep = STEPS[currentIndex + 1];
      if (nextStep === 'completed') {
        markFinished(userId);
        set({ currentStep: null, isActive: false });
      } else {
        set({ currentStep: nextStep });
      }
    }
  },

  skipWalkthrough: () => {
    markFinished(get().userId);
    set({ currentStep: null, isActive: false });
  },

  completeWalkthrough: (userId?: string) => {
    markFinished(userId ?? get().userId);
    set({ currentStep: null, isActive: false });
  },

  setStep: (step: WalkthroughStep) => {
    set({ currentStep: step, isActive: true });
  },

  resetWalkthrough: () => {
    const { userId } = get();
    if (userId) {
      try {
        localStorage.removeItem(doneKey(userId));
      } catch {
        // nothing to forget
      }
    }
    set({ currentStep: null, isActive: false });
  }
}));
