import type { PaymentMethod, PaymentState, PaymentStatus } from "@/types";

export const PAYMENT_RECOVERY_STORAGE_KEY = "hhk.phonepe.payment.v1";

export interface PaymentRecoveryState {
  orderNumber: string;
  merchantOrderId: string | null;
  state: PaymentState | null;
  paymentStatus: PaymentStatus | null;
  lastPollTime: number | null;
  paymentMethod: Extract<PaymentMethod, "partial_cod" | "upi">;
  /** Backend-calculated integer INR rupees. */
  onlineAmount: number | null;
  /** Backend-calculated integer INR rupees. */
  codAmount: number | null;
  timestamp: number;
  guestToken: string;
}

const ORDER_NUMBER_PATTERN = /^ORD-\d{8}-[A-F0-9]{12}$/;
const MERCHANT_ORDER_ID_PATTERN = /^[A-Za-z0-9_-]{1,63}$/;
const PAYMENT_STATES = new Set<PaymentState>([
  "CREATED",
  "PENDING",
  "COMPLETED",
  "FAILED",
  "EXPIRED",
]);
const PAYMENT_STATUSES = new Set<PaymentStatus>([
  "pending",
  "partially_paid",
  "paid",
  "failed",
  "refunded",
]);

export function isValidPaymentOrderNumber(value: unknown): value is string {
  return typeof value === "string" && ORDER_NUMBER_PATTERN.test(value);
}

export function isValidOrderAccessToken(value: unknown): value is string {
  return (
    typeof value === "string" && value.length >= 32 && value.length <= 4096
  );
}

function isPaymentAmount(value: unknown): value is number {
  return (
    typeof value === "number" &&
    Number.isFinite(value) &&
    value >= 0 &&
    Number.isSafeInteger(value * 100)
  );
}

function normalizeRecoveryState(value: unknown): PaymentRecoveryState | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const record = value as Record<string, unknown>;
  const valid =
    isValidPaymentOrderNumber(record.orderNumber) &&
    (record.merchantOrderId === null ||
      (typeof record.merchantOrderId === "string" &&
        MERCHANT_ORDER_ID_PATTERN.test(record.merchantOrderId))) &&
    (record.state === null ||
      (typeof record.state === "string" &&
        PAYMENT_STATES.has(record.state as PaymentState))) &&
    (record.paymentStatus === undefined ||
      record.paymentStatus === null ||
      (typeof record.paymentStatus === "string" &&
        PAYMENT_STATUSES.has(record.paymentStatus as PaymentStatus))) &&
    (record.lastPollTime === null ||
      (typeof record.lastPollTime === "number" &&
        Number.isSafeInteger(record.lastPollTime) &&
        record.lastPollTime >= 0)) &&
    (record.paymentMethod === "upi" ||
      record.paymentMethod === "partial_cod" ||
      record.paymentMethod === "phonepe") &&
    (record.onlineAmount === undefined ||
      record.onlineAmount === null ||
      isPaymentAmount(record.onlineAmount)) &&
    (record.codAmount === undefined ||
      record.codAmount === null ||
      isPaymentAmount(record.codAmount)) &&
    typeof record.timestamp === "number" &&
    Number.isSafeInteger(record.timestamp) &&
    record.timestamp > 0 &&
    isValidOrderAccessToken(record.guestToken);
  if (!valid) return null;

  return {
    orderNumber: record.orderNumber as string,
    merchantOrderId: record.merchantOrderId as string | null,
    state: record.state as PaymentState | null,
    paymentStatus:
      (record.paymentStatus as PaymentStatus | null | undefined) ?? null,
    lastPollTime: record.lastPollTime as number | null,
    paymentMethod:
      record.paymentMethod === "partial_cod" ? "partial_cod" : "upi",
    onlineAmount: (record.onlineAmount as number | null | undefined) ?? null,
    codAmount: (record.codAmount as number | null | undefined) ?? null,
    timestamp: record.timestamp as number,
    guestToken: record.guestToken as string,
  };
}

export function readPaymentRecovery(): PaymentRecoveryState | null {
  if (typeof window === "undefined") return null;
  try {
    const value: unknown = JSON.parse(
      window.localStorage.getItem(PAYMENT_RECOVERY_STORAGE_KEY) ?? "null",
    );
    const recovery = normalizeRecoveryState(value);
    if (!recovery || recovery.state === "COMPLETED") return null;
    return recovery;
  } catch {
    return null;
  }
}

export function writePaymentRecovery(
  recovery: PaymentRecoveryState | null,
): void {
  if (typeof window === "undefined") return;
  if (!recovery || recovery.state === "COMPLETED") {
    clearPaymentRecovery();
    return;
  }
  window.localStorage.setItem(
    PAYMENT_RECOVERY_STORAGE_KEY,
    JSON.stringify(recovery),
  );
}

export function clearPaymentRecovery(): void {
  if (typeof window === "undefined") return;
  window.localStorage.removeItem(PAYMENT_RECOVERY_STORAGE_KEY);
}
