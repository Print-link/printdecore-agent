import { apiClient } from "./client";

// ─── Types ──────────────────────────────────────────────────────────────

/** starter = Pay as you go, growth = Basic, pro = Pro, enterprise = Enterprise */
export type PlanSlug = "starter" | "growth" | "pro" | "enterprise";

export interface Plan {
  id: string;
  slug: PlanSlug;
  name: string;
  /** Pesewas */
  priceMonthly: number;
  priceYearly: number;
  /** Percentage, e.g. 5 */
  commissionRate: number;
  tagline: string | null;
  /** Orders a month the plan is sized for; null = no figure. Never a block. */
  includedOrders: number | null;
  /** Founding agents' prices (pesewas) and rate; null = none */
  foundingPriceMonthly: number | null;
  foundingPriceYearly: number | null;
  foundingCommissionRate: number | null;
  /** false = agreed per shop (Enterprise) */
  isSelfServe: boolean;
  sortOrder: number;
  maxBranches: number;
  maxClerksPerBranch: number;
  maxOrdersPerMonth: number;
  maxServices: number;
  maxWhatsappNumbers: number;
  maxCustomRoles: number;
  maxBroadcastsPerMonth: number;
  hasWhatsapp: boolean;
  hasCrm: boolean;
  hasPaystackSubaccount: boolean;
  hasAnalyticsExport: boolean;
  hasWhiteLabel: boolean;
  hasApiAccess: boolean;
  hasPrioritySupport: boolean;
  paystackMonthlyPlanCode: string | null;
  paystackYearlyPlanCode: string | null;
}

export interface Subscription {
  id: string;
  managerId: string;
  planId: string;
  status: "trialing" | "active" | "past_due" | "cancelled" | "expired";
  billingCycle: "monthly" | "yearly" | null;
  trialStartsAt: string | null;
  trialEndsAt: string | null;
  currentPeriodStart: string | null;
  currentPeriodEnd: string | null;
  paystackSubscriptionCode: string | null;
  isFounding: boolean;
  /** Renewal is off: the plan stays until currentPeriodEnd. Missing on older backends. */
  cancelAtPeriodEnd?: boolean;
  pastDueSince?: string | null;
  cancelledAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface FoundingStatus {
  /** Joined on or before the founding deadline */
  isFoundingAgent: boolean;
  /** YYYY-MM-DD */
  deadline: string;
  /** When founding prices stop being offered (ISO) */
  foundingPricesUntil: string | null;
  foundingPricesActive: boolean;
  /** Months a founding shop's first Growth or Enterprise trial lasts. Missing on older backends. */
  freeMonths?: number;
}

export interface CurrentPlanResponse {
  plan: Plan;
  subscription: Subscription;
  isTrialing: boolean;
  daysRemaining: number | null;
  founding: FoundingStatus;
  /** True until a new shop picks its first plan. Missing on older backends. */
  needsPlan?: boolean;
  /** Past due: when the shop moves to Starter if still unpaid */
  graceEndsAt?: string | null;
  /** The plan renews from a saved card. False when the shop pays each period (MoMo, bank). */
  paysByCard?: boolean;
}

/** What the shop's plan allows, for the owner and staff alike */
export interface PlanAccess {
  plan: Plan;
  status: Subscription["status"];
  isTrialing: boolean;
  daysRemaining: number | null;
  trialEndsAt: string | null;
  currentPeriodEnd: string | null;
  cancelAtPeriodEnd: boolean;
  graceEndsAt: string | null;
  /** The plan renews from a saved card. Missing on older backends. */
  paysByCard?: boolean;
  billingCycle?: "monthly" | "yearly" | null;
}

export type PaymentMethod = "momo" | "bank" | "card" | "cash" | "other";

export interface PlanPayment {
  reference: string;
  /** Missing on older backends */
  invoiceNumber?: string | null;
  method?: PaymentMethod | null;
  amount: number;
  currency: string;
  paidAt: string;
  periodEnd: string | null;
  planName: string;
}

/** What a shop wants printed on its invoices. Every field is optional. */
export interface BillingProfile {
  businessName: string | null;
  taxId: string | null;
  /** Also gets a copy of every billing email */
  billingEmail: string | null;
  address: string | null;
}

export interface Invoice {
  invoiceNumber: string;
  reference: string;
  amount: number;
  currency: string;
  method: PaymentMethod | null;
  paidAt: string;
  periodStart: string | null;
  periodEnd: string | null;
  billingCycle: "monthly" | "yearly" | null;
  planName: string;
  ownerName: string;
  ownerEmail: string;
  ownerPhone: string | null;
  billingDetails: BillingProfile;
}

export interface SubscribeResponse {
  authorizationUrl: string;
  accessCode: string;
  reference: string;
}

/** Until the backend has the launch plans (migration 101), the founding
 * status and the new plan fields are missing: treat them as off */
export const NO_FOUNDING: FoundingStatus = {
  isFoundingAgent: false,
  deadline: "",
  foundingPricesUntil: null,
  foundingPricesActive: false,
};

export function withPlanDefaults(plan: Plan): Plan {
  return {
    ...plan,
    tagline: plan.tagline ?? null,
    includedOrders: plan.includedOrders ?? null,
    foundingPriceMonthly: plan.foundingPriceMonthly ?? null,
    foundingPriceYearly: plan.foundingPriceYearly ?? null,
    foundingCommissionRate: plan.foundingCommissionRate ?? null,
    isSelfServe: plan.isSelfServe ?? plan.slug !== "enterprise",
    sortOrder: plan.sortOrder ?? 0,
  };
}

// ─── API ────────────────────────────────────────────────────────────────

export const subscriptionApi = {
  getPlans: async (): Promise<Plan[]> => {
    const { data } = await apiClient.get("/subscriptions/plans");
    return data.data;
  },

  getCurrent: async (): Promise<CurrentPlanResponse> => {
    const { data } = await apiClient.get("/subscriptions/current");
    return data.data;
  },

  getAccess: async (): Promise<PlanAccess> => {
    const { data } = await apiClient.get("/subscriptions/access");
    return data.data;
  },

  getPayments: async (): Promise<PlanPayment[]> => {
    const { data } = await apiClient.get("/subscriptions/payments");
    return data.data;
  },

  /** Turn renewal back on before a cancelled plan ends */
  resume: async (): Promise<{ message: string }> => {
    const { data } = await apiClient.post("/subscriptions/resume");
    return data;
  },

  /** A new shop's first plan: Starter starts at once, Growth and Enterprise as a free trial */
  choose: async (planSlug: PlanSlug): Promise<Subscription> => {
    const { data } = await apiClient.post("/subscriptions/choose", { planSlug });
    return data.data;
  },

  subscribe: async (params: {
    planSlug: PlanSlug;
    billingCycle: "monthly" | "yearly";
  }): Promise<SubscribeResponse> => {
    const { data } = await apiClient.post("/subscriptions/subscribe", params);
    return data.data;
  },

  /** Pay once for a month or a year: mobile money, bank transfer or card. Nothing renews by itself. */
  payOnce: async (params: { planSlug: PlanSlug; billingCycle: "monthly" | "yearly" }): Promise<SubscribeResponse> => {
    const { data } = await apiClient.post("/subscriptions/pay", params);
    return data.data;
  },

  getBillingProfile: async (): Promise<BillingProfile> => {
    const { data } = await apiClient.get("/subscriptions/billing-profile");
    return data.data;
  },

  saveBillingProfile: async (profile: BillingProfile): Promise<BillingProfile> => {
    const { data } = await apiClient.put("/subscriptions/billing-profile", profile);
    return data.data;
  },

  getInvoice: async (invoiceNumber: string): Promise<Invoice> => {
    const { data } = await apiClient.get(`/subscriptions/invoices/${encodeURIComponent(invoiceNumber)}`);
    return data.data;
  },

  cancel: async (): Promise<{ message: string }> => {
    const { data } = await apiClient.post("/subscriptions/cancel");
    return data;
  },

  getHistory: async (): Promise<Subscription[]> => {
    const { data } = await apiClient.get("/subscriptions/history");
    return data.data;
  },

  updatePaymentMethod: async (): Promise<{ url: string }> => {
    const { data } = await apiClient.post("/subscriptions/update-payment");
    return data.data;
  },
};
