import { cn } from "../../lib/utils";

// Every picture in the folder, by file name. Sources and licences: its README.
const files = import.meta.glob<string>("../../assets/illustrations/*.webp", { eager: true, query: "?url", import: "default" });
const urls = Object.fromEntries(Object.entries(files).map(([path, url]) => [path.split("/").pop()!.replace(".webp", ""), url]));

export type ArtName =
  | "branch"
  | "payment"
  | "services"
  | "orders"
  | "messages"
  | "artworks"
  | "promos"
  | "boost"
  | "contacts"
  | "broadcasts"
  | "quick-replies"
  | "reports"
  | "team"
  | "roles"
  | "invitations"
  | "activity"
  | "printers"
  | "search"
  | "not-found";

const SIZE = { sm: "w-28", md: "w-48", lg: "w-64 sm:w-80" } as const;

/** A 3D picture for an empty page. Decorative: the words beside it say everything. */
export function Illustration({ name, size = "md", className }: { name: ArtName; size?: keyof typeof SIZE; className?: string }) {
  const src = urls[name];
  if (!src) return null;
  return (
    <img
      src={src}
      alt=""
      width={800}
      height={600}
      decoding="async"
      draggable={false}
      className={cn("h-auto max-w-full select-none", SIZE[size], className)}
    />
  );
}
