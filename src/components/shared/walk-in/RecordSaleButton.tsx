import { useLocation } from "react-router-dom";
import { useRecordSale } from "../../../stores/recordSaleStore";
import { Button } from "../../ui";
import { Plus } from "../../icons";
import { cn } from "../../../lib/utils";

/** Pages you look through. Forms, chats and settings keep the bottom of the screen for themselves. */
const FLOATS_ON = [
  "/app/home",
  "/app/orders",
  "/app/jobs",
  "/app/orders/walk-in",
  "/app/pricing",
  "/app/artworks",
  "/app/marketing",
  "/app/reports",
  "/app/user-management",
  "/app/branches",
];

const clean = (pathname: string) => pathname.replace(/\/$/, "");

/** In the top bar, from tablets up */
export function RecordSaleTopButton() {
  const setOpen = useRecordSale((s) => s.setOpen);
  return (
    <Button icon={Plus} className="hidden md:inline-flex" onClick={() => setOpen(true)}>
      Sale
    </Button>
  );
}

/** On phones: over the page, at the thumb */
export function RecordSaleFloatingButton() {
  const { pathname } = useLocation();
  const { open, setOpen, covered } = useRecordSale();
  if (open || covered > 0 || !FLOATS_ON.includes(clean(pathname))) return null;
  return (
    <button
      type="button"
      aria-label="Record a walk-in sale"
      onClick={() => setOpen(true)}
      className={cn(
        "md:hidden fixed right-4 bottom-[calc(1rem+env(safe-area-inset-bottom))] z-30",
        "inline-flex items-center gap-2 h-14 pl-4 pr-5 rounded-full bg-amber-400 text-gray-900 font-semibold shadow-lg shadow-black/25 active:bg-amber-500",
      )}
    >
      <Plus size={24} />
      Sale
    </button>
  );
}
