import type { PaymentRecoveryState } from "./store/payment-recovery.storage";
import {
  isValidOrderAccessToken,
  isValidPaymentOrderNumber,
} from "./store/payment-recovery.storage";
import type { PaymentState, PaymentStatus } from "@/types";

export const TERMINAL_PAYMENT_STATES = new Set<PaymentState>([
  "COMPLETED",
  "FAILED",
  "EXPIRED",
]);

export function isTerminalPaymentState(state: PaymentState): boolean {
  return TERMINAL_PAYMENT_STATES.has(state);
}

export function isPaymentRecoveryStale(
  recovery: PaymentRecoveryState,
  now: number,
  maxAgeMs: number,
): boolean {
  const age = now - recovery.timestamp;
  return age < -5 * 60_000 || age > maxAgeMs;
}

export function resolvePaymentRecovery({
  storedRecovery,
  urlOrderNumber,
  storedGuestToken,
  now = Date.now(),
}: {
  storedRecovery: PaymentRecoveryState | null;
  urlOrderNumber: string | null;
  storedGuestToken: string | null;
  now?: number;
}): PaymentRecoveryState | null {
  if (storedRecovery) return storedRecovery;
  if (
    !isValidPaymentOrderNumber(urlOrderNumber) ||
    !isValidOrderAccessToken(storedGuestToken)
  )
    return null;

  // The URL supplies only an identifier. The backend still decides the status.
  return {
    orderNumber: urlOrderNumber,
    merchantOrderId: null,
    state: null,
    paymentStatus: null,
    lastPollTime: null,
    paymentMethod: "upi",
    onlineAmount: null,
    codAmount: null,
    timestamp: now,
    guestToken: storedGuestToken,
  };
}

export function createPhonePeRetryRecovery(
  recovery: PaymentRecoveryState,
  timestamp = Date.now(),
): PaymentRecoveryState {
  return {
    ...recovery,
    merchantOrderId: null,
    state: null,
    paymentStatus: null,
    lastPollTime: null,
    timestamp,
  };
}

export interface PaymentStatusPresentation {
  title: string;
  message: string;
}

export function getPaymentStatusPresentation(
  state: PaymentState,
  paymentStatus?: PaymentStatus | null,
): PaymentStatusPresentation {
  switch (state) {
    case "PENDING":
      return {
        title: "Verifying your UPI payment",
        message: "Waiting for payment confirmation...",
      };
    case "CREATED":
      return {
        title: "Verifying payment...",
        message: "Payment is still being processed.",
      };
    case "COMPLETED":
      if (paymentStatus === "partially_paid")
        return {
          title: "30% Paid Successfully",
          message:
            "Your online payment was verified. The remaining amount will be collected on delivery.",
        };
      if (paymentStatus === "refunded")
        return {
          title: "Payment refunded",
          message: "The backend has confirmed that this payment was refunded.",
        };
      return {
        title: "Payment confirmed.",
        message: "Your payment was verified and your order is confirmed.",
      };
    case "FAILED":
      return {
        title: "Payment failed",
        message: "Your UPI payment could not be completed.",
      };
    case "EXPIRED":
      return {
        title: "Payment session expired",
        message: "This UPI payment attempt has expired.",
      };
  }
}
