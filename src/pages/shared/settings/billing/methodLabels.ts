import type { PaymentMethod } from "../../../../services/api/subscriptions";

export const METHOD_LABEL: Record<PaymentMethod, string> = {
	momo: "Mobile money",
	bank: "Bank transfer",
	card: "Card",
	cash: "Cash",
	other: "Other",
};
