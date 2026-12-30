import { useEffect } from "react";
import { create } from "zustand";

interface RecordSaleState {
  /** The walk-in sale form, which opens over whichever page you're on */
  open: boolean;
  setOpen: (open: boolean) => void;
  /** Screens now showing that need the bottom of a phone for themselves */
  covered: number;
}

export const useRecordSale = create<RecordSaleState>((set) => ({
  open: false,
  setOpen: (open) => set({ open }),
  covered: 0,
}));

/** Put inside a screen with its own buttons at the bottom, to keep the floating one off it */
export function HideFloatingSale() {
  useEffect(() => {
    useRecordSale.setState((s) => ({ covered: s.covered + 1 }));
    return () => useRecordSale.setState((s) => ({ covered: s.covered - 1 }));
  }, []);
  return null;
}
