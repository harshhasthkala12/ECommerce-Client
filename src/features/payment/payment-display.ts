import type {
  HistoricalPaymentMethod,
  PaymentMethod,
  PaymentStatus,
} from "@/types";

export type OnlinePaymentMethod = Extract<PaymentMethod, "partial_cod" | "upi">;

export function normalizePaymentMethod(
  method: HistoricalPaymentMethod,
): PaymentMethod {
  return method === "phonepe" ? "upi" : method;
}

export function isOnlinePaymentMethod(
  method: PaymentMethod,
): method is OnlinePaymentMethod {
  return method === "partial_cod" || method === "upi";
}

export function getPaymentMethodLabel(method: HistoricalPaymentMethod): string {
  switch (normalizePaymentMethod(method)) {
    case "cod":
      return "Cash on Delivery";
    case "partial_cod":
      return "Partial COD";
    case "upi":
      return "UPI Payment";
  }
}

export function getPaymentStatusLabel(status: PaymentStatus): string {
  switch (status) {
    case "pending":
      return "Pending";
    case "partially_paid":
      return "Partially Paid";
    case "paid":
      return "Paid";
    case "failed":
      return "Failed";
    case "refunded":
      return "Refunded";
  }
}
