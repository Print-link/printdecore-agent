import type { SetupStep } from "../hooks/useShopSetup";

/** The setup button on screen, for the guide to point at */
export const SETUP_ACTION_ID = "setup-action";

export const SETUP: Record<
  SetupStep,
  { title: string; description: string; action: string; path: string; staffTitle: string; staffDescription: string }
> = {
  branch: {
    title: "Create your first branch",
    description: "Add your shop's name, location and opening hours.",
    action: "Create branch",
    path: "/app/branches/create",
    staffTitle: "You're not on a branch yet",
    staffDescription: "Ask the shop owner to add you to one.",
  },
  payment: {
    title: "Add a payment method",
    description: "Choose the bank account or mobile money wallet you want to be paid into.",
    action: "Add payment method",
    path: "/app/branch-info/payments",
    staffTitle: "This shop can't be paid yet",
    staffDescription: "Ask the shop owner to add a payment method. Only they can do this.",
  },
  services: {
    title: "Add your services",
    description: "List what you print and what it costs.",
    action: "Add a service",
    path: "/app/pricing?add=1",
    staffTitle: "No services yet",
    staffDescription: "Ask the shop owner to add services and prices. Only they can do this.",
  },
};

/** The pages with the full picture and the guide's tips. Everywhere else stays plain. */
const MAIN_PAGES = ["/app/home", "/app/orders", "/app/messages", "/app/pricing", "/app/branches"];
export const isMainPage = (pathname: string) => MAIN_PAGES.some((p) => pathname === p || pathname.startsWith(p + "/"));

/** The phone's menu button, and where each step lives in the menu */
export const MENU_BUTTON_ID = "walkthrough-menu";
export const SETUP_NAV_ID: Record<SetupStep, string> = {
  branch: "walkthrough-branches-nav",
  payment: "walkthrough-shop-settings-nav",
  services: "walkthrough-pricing-nav",
};
