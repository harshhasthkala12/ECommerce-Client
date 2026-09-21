export type PaymentState =
  "CREATED" | "PENDING" | "COMPLETED" | "FAILED" | "EXPIRED";

export type PaymentStatus =
  "pending" | "partially_paid" | "paid" | "failed" | "refunded";

interface PhonePePaymentResponseBase {
  merchantOrderId: string;
  /** Integer INR paise. */
  amount: number;
  currency: "INR";
  expireAt?: string;
  state: PaymentState;
  paymentStatus: PaymentStatus;
}

export interface InitiatePaymentResponse extends PhonePePaymentResponseBase {
  expireAt: string;
  state: "PENDING";
  /** Temporary private checkout URL. Never log or persist it. */
  tokenUrl: string;
}

export type PaymentStatusResponse = PhonePePaymentResponseBase;

export type PaymentErrorCode =
  | "PAYMENT_NOT_FOUND"
  | "PAYMENT_ALREADY_COMPLETED"
  | "ORDER_NOT_FOUND"
  | "ORDER_NOT_PAYABLE"
  | "PAYMENT_ATTEMPT_LIMIT_REACHED"
  | "INVALID_ORDER_STATUS_TRANSITION"
  | "PAYMENT_METHOD_NOT_SUPPORTED"
  | "INVALID_PAYMENT_AMOUNT"
  | "INVALID_MERCHANT_ORDER_ID"
  | "PAYMENT_AMOUNT_MISMATCH"
  | "PAYMENT_PROVIDER_REQUEST_ERROR"
  | "PAYMENT_PROVIDER_ERROR"
  | "PAYMENT_PROVIDER_TIMEOUT"
  | "PAYMENT_PROVIDER_NETWORK_ERROR"
  | "PAYMENT_PROVIDER_RESPONSE_INVALID"
  | "PAYMENT_INITIATION_IN_PROGRESS"
  | "PAYMENT_PERSISTENCE_CONFLICT"
  | "INTERNAL_SERVER_ERROR";
