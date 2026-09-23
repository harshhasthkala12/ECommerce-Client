import "server-only";

import type { NormalizedCustomer } from "@/lib/email/customer-template";

export const ADMIN_EMAIL_SUBJECT = "New Order";

export function createAdminEmailText(customer: NormalizedCustomer): string {
  const prefix = "Order received from ";

  // Keep the complete plain-text body below the requested 100 characters.
  return `${prefix}${customer.name}`.slice(0, 99);
}
