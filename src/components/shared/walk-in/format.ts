import type { PaymentMethod } from "../../../services/api/walkInSales";

export const METHOD_LABEL: Record<PaymentMethod, string> = { cash: "Cash", momo: "MoMo", bank: "Card or bank" };

export const saleTime = (iso: string) => new Date(iso).toLocaleTimeString("en-GH", { hour: "numeric", minute: "2-digit" });
