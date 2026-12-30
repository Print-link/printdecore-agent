import { create } from "zustand";
import { formatCurrency } from "../lib/utils";

/** Kept on this device, and through logout, so amounts someone hid never show again by themselves */
export const HIDE_AMOUNTS_KEY = "pd-hide-amounts";

const read = () => {
  try {
    return localStorage.getItem(HIDE_AMOUNTS_KEY) === "1";
  } catch {
    return false;
  }
};

interface HideAmountsState {
  hidden: boolean;
  toggle: () => void;
}

/** The eye on Home and Walk-in sales: hides money from people looking over the counter */
export const useHideAmounts = create<HideAmountsState>((set, get) => ({
  hidden: read(),
  toggle: () => {
    const hidden = !get().hidden;
    set({ hidden });
    try {
      localStorage.setItem(HIDE_AMOUNTS_KEY, hidden ? "1" : "0");
    } catch {
      // storage unavailable; it lasts for this visit
    }
  },
}));

/** Money for those pages: dots while amounts are hidden */
export function useAmount(): typeof formatCurrency {
  const hidden = useHideAmounts((s) => s.hidden);
  return hidden ? () => "GH₵ ••••" : formatCurrency;
}
