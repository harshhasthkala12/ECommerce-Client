import type { PaymentRecoveryState } from "@/features/payment";
import {
  isOnlinePaymentMethod,
  normalizePaymentMethod,
} from "@/features/payment/payment-display";
import type { InitiatePaymentResponse, OrderCreateResponse } from "@/types";

export interface PhonePeHandoffDependencies {
  initiate(orderNumber: string): Promise<InitiatePaymentResponse>;
  persist(recovery: PaymentRecoveryState): void;
  redirect(tokenUrl: string): void;
}

export function createPhonePeRecovery(
  response: OrderCreateResponse,
  timestamp = Date.now(),
): PaymentRecoveryState {
  if (!response.accessToken)
    throw new Error("The order access token is missing from the response.");
  const paymentMethod = normalizePaymentMethod(response.order.payment.method);
  if (!isOnlinePaymentMethod(paymentMethod))
    throw new Error("This Order does not require an online payment handoff.");

  return {
    orderNumber: response.order.orderNumber,
    merchantOrderId: null,
    state: null,
    paymentStatus: response.order.payment.status,
    lastPollTime: null,
    paymentMethod,
    onlineAmount: response.order.payment.onlineAmount,
    codAmount: response.order.payment.codAmount,
    timestamp,
    guestToken: response.accessToken,
  };
}

export async function handoffPhonePePayment(
  recovery: PaymentRecoveryState,
  dependencies: PhonePeHandoffDependencies,
): Promise<PaymentRecoveryState> {
  const response = await dependencies.initiate(recovery.orderNumber);
  const initiatedRecovery: PaymentRecoveryState = {
    ...recovery,
    merchantOrderId: response.merchantOrderId,
    state: response.state,
    paymentStatus: response.paymentStatus,
  };

  // The recovery record must be durable before browser navigation begins.
  dependencies.persist(initiatedRecovery);
  dependencies.redirect(response.tokenUrl);
  return initiatedRecovery;
}

export function redirectToPhonePe(tokenUrl: string): void {
  window.location.href = tokenUrl;
}
