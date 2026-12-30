import { apiClient } from "./client";

export type PaymentMethod = "cash" | "momo" | "bank";
export type WalkInPeriod = "today" | "7d" | "30d";

export interface WalkInSale {
  id: string;
  branchId: string;
  branchName: string;
  item: string;
  quantity: number;
  amount: number;
  paymentMethod: PaymentMethod;
  customerName: string | null;
  customerPhone: string | null;
  note: string | null;
  recordedBy: string | null;
  createdAt: string;
  cancelled: boolean;
  cancelReason: string | null;
  canCancel: boolean;
}

export interface WalkInSales {
  period: WalkInPeriod;
  /** False when these are only the person's own sales */
  everyone: boolean;
  total: number;
  count: number;
  byMethod: Record<PaymentMethod, number>;
  /** The latest 200 */
  sales: WalkInSale[];
}

export interface NewWalkInSale {
  /** Picked here, so sending the same sale again never records it twice */
  id: string;
  branchId: string;
  serviceId?: string;
  itemName?: string;
  quantity: number;
  amount: number;
  paymentMethod: PaymentMethod;
  customerName?: string;
  customerPhone?: string;
  note?: string;
}

export const walkInSalesApi = {
  /** One branch, or every branch the person has */
  list: async (branchId: string | null, period: WalkInPeriod): Promise<WalkInSales> =>
    (await apiClient.get("/walk-in-sales", { params: { period, ...(branchId && { branchId }) } })).data.data,
  /** What the branch sells, most recorded first */
  services: async (branchId: string): Promise<{ id: string; name: string }[]> =>
    (await apiClient.get("/walk-in-sales/services", { params: { branchId } })).data.data,
  record: async (sale: NewWalkInSale): Promise<WalkInSale> => (await apiClient.post("/walk-in-sales", sale)).data.data,
  cancel: async (id: string, reason: string): Promise<WalkInSale> =>
    (await apiClient.post(`/walk-in-sales/${id}/cancel`, { reason })).data.data,
};
