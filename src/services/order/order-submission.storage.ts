import type { OrderCreateRequest } from "@/types/order";

export const ORDER_SUBMISSION_STORAGE_KEY = "hhk-order-submission";
export class OrderSubmissionStorageError extends Error {}

/** Reuse an unchanged order's idempotency key across failures and page reloads. */
export async function getOrderSubmissionKey(
  payload: OrderCreateRequest,
): Promise<string> {
  const bytes = await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(JSON.stringify(payload)),
  );
  const fingerprint = Array.from(new Uint8Array(bytes), (byte) =>
    byte.toString(16).padStart(2, "0"),
  ).join("");
  try {
    const saved: unknown = JSON.parse(
      localStorage.getItem(ORDER_SUBMISSION_STORAGE_KEY) ?? "null",
    );
    if (
      saved !== null &&
      typeof saved === "object" &&
      "fingerprint" in saved &&
      "key" in saved &&
      saved.fingerprint === fingerprint &&
      typeof saved.key === "string" &&
      /^[a-f\d]{8}-[a-f\d]{4}-4[a-f\d]{3}-[89ab][a-f\d]{3}-[a-f\d]{12}$/i.test(
        saved.key,
      )
    )
      return saved.key;
  } catch {
    /* Replace an invalid record; failure to save below blocks submission. */
  }
  const key = crypto.randomUUID();
  try {
    localStorage.setItem(
      ORDER_SUBMISSION_STORAGE_KEY,
      JSON.stringify({ fingerprint, key }),
    );
  } catch {
    throw new OrderSubmissionStorageError(
      "Your browser could not save the order retry details. Please enable browser storage before placing an order.",
    );
  }
  return key;
}

export function clearOrderSubmission() {
  try {
    localStorage.removeItem(ORDER_SUBMISSION_STORAGE_KEY);
  } catch {
    /* Do not report a confirmed order as failed because browser cleanup failed. */
  }
}
