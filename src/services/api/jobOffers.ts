import axios from "axios";
import { apiClient } from "./client";

/** A job offered to the shop. The first shop to accept gets it; the customer pays after that. */
export interface JobOffer {
  orderId: string;
  orderNumber: string;
  /** direct: the customer chose this shop · broadcast: offered to several shops */
  kind: "direct" | "broadcast";
  /** taken: another shop accepted first */
  status: "open" | "taken" | "accepted" | "declined" | "closed";
  /** Accept first, then send a price */
  needsQuote: boolean;
  title: string;
  quantity?: number;
  items: { name: string; quantity: number }[];
  details?: string;
  files: { name: string; url?: string }[];
  customerTotal?: number;
  /** What the shop is paid, after Printdecore's fee */
  shopEarns?: number;
  fulfilmentType?: "delivery" | "pickup";
  distanceKm?: number;
  customerFirstName?: string;
  offeredAt: string;
  respondBy?: string;
  serverTime: string;
  /** Which of your branches it was offered to */
  branchId: string;
  /** Server clock minus this device's, so the countdown is right on a wrong clock */
  clockOffset: number;
}

/** Why it couldn't be done, in the server's words; `gone` when the job is no longer there to take */
export class JobOfferError extends Error {
  gone: boolean;
  constructor(message: string, gone: boolean) {
    super(message);
    this.gone = gone;
  }
}

const fail = (error: unknown): never => {
  if (!axios.isAxiosError(error)) throw error;
  const data = error.response?.data as { message?: string; code?: string } | undefined;
  throw new JobOfferError(data?.message ?? "We couldn't connect to Printdecore. Check your connection and try again.", ["JOB_TAKEN", "JOB_CLOSED", "NOT_OFFERED"].includes(data?.code ?? ""));
};

export async function getJobOffers(branchId: string): Promise<JobOffer[]> {
  const response = await apiClient.get("/job-offers", { params: { branchId } });
  const received = Date.now();
  return ((response.data.data ?? []) as JobOffer[]).map((o) => ({
    ...o,
    branchId,
    clockOffset: new Date(o.serverTime).getTime() - received,
  }));
}

export const acceptJobOffer = (offer: Pick<JobOffer, "orderId" | "branchId">): Promise<{ needsQuote: boolean; message: string }> =>
  apiClient
    .post(`/job-offers/${offer.orderId}/accept`, { branchId: offer.branchId })
    .then((r) => ({ needsQuote: !!r.data.data?.needsQuote, message: r.data.message }))
    .catch(fail);

export const declineJobOffer = (offer: Pick<JobOffer, "orderId" | "branchId">, reason: string): Promise<string> =>
  apiClient
    .post(`/job-offers/${offer.orderId}/decline`, { branchId: offer.branchId, reason })
    .then((r) => r.data.message)
    .catch(fail);
