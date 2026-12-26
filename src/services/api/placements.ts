import { apiClient } from "./client";

/** What a shop can buy, and anything stopping it */
export interface BoostOffer {
  weekPricePesewas: number;
  maxWeeks: number;
  radiusKm: number;
  slots: number;
  minRating: number;
  blockers: string[];
  rating: { average: number; count: number };
  boostedUntil: string | null;
}

export interface BoostResults {
  views: number;
  taps: number;
  orders: number;
  ordersBefore: number;
}

export interface BoostCampaign {
  id: string;
  branchId: string;
  weeks: number;
  amountPesewas: number;
  currency: string;
  status: "pending" | "paid" | "cancelled";
  state?: "scheduled" | "running" | "ended";
  startsAt: string | null;
  endsAt: string | null;
  paidAt: string | null;
  cancelledAt: string | null;
  createdAt: string;
  results?: BoostResults;
}

async function getBoost(branchId: string): Promise<{ offer: BoostOffer; campaigns: BoostCampaign[] }> {
  const res = await apiClient.get("/placements/boost", { params: { branchId } });
  return res.data.data;
}

async function startCheckout(branchId: string, weeks: number): Promise<{ authorizationUrl: string; reference: string }> {
  const res = await apiClient.post("/placements/boost/checkout", { branchId, weeks });
  return res.data.data;
}

async function confirm(reference: string): Promise<BoostCampaign> {
  const res = await apiClient.post("/placements/boost/confirm", { reference });
  return res.data.data;
}

export const placementApi = { getBoost, startCheckout, confirm };
