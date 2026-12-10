import { timingSafeEqual } from "node:crypto";

import { NextResponse } from "next/server";
import { z } from "zod";

import {
  ADMIN_EMAIL_SUBJECT,
  createAdminEmailText,
} from "@/lib/email/admin-template";
import {
  createCustomerEmailHtml,
  CUSTOMER_EMAIL_SUBJECT,
  type NormalizedCustomer,
} from "@/lib/email/customer-template";
import {
  getAdminAccount,
  getEmailSender,
  getEmailSiteUrl,
  getEmailTransporter,
  getEmailTriggerSecret,
} from "@/lib/email/transporter";
import type { OrderResponse } from "@/types";

export const runtime = "nodejs";

const safeMoney = z.number().int().nonnegative().max(Number.MAX_SAFE_INTEGER);
const requiredText = (maximum: number) => z.string().trim().min(1).max(maximum);
const optionalText = (maximum: number) =>
  z.string().trim().min(1).max(maximum).optional();

const addressSchema = z.object({
  fullName: requiredText(120),
  phone: requiredText(32),
  email: z.email().max(320).optional(),
  addressLine1: requiredText(200),
  addressLine2: optionalText(200),
  city: requiredText(100),
  state: requiredText(100),
  postalCode: requiredText(20),
  country: requiredText(2),
  landmark: optionalText(200),
});

const customerSchema = z.object({
  customerName: optionalText(120),
  guestEmail: z.email().max(320).optional(),
  guestPhone: optionalText(32),
});

const orderSchema: z.ZodType<OrderResponse> = z.object({
  orderNumber: requiredText(100),
  status: z.enum([
    "pending",
    "confirmed",
    "shipped",
    "delivered",
    "cancelled",
    "failed",
    "returned",
    "refunded",
  ]),
  customer: customerSchema.optional(),
  pricing: z.object({
    currency: z.literal("INR"),
    subtotal: safeMoney,
    discount: safeMoney,
    shippingFee: safeMoney,
    grandTotal: safeMoney,
  }),
  appliedDiscount: z
    .object({
      discountId: requiredText(200),
      title: requiredText(200),
      discountMode: z.enum(["FLAT", "UPTO"]),
      discountType: z.enum(["AMOUNT", "PERCENTAGE"]),
      value: safeMoney,
    })
    .optional(),
  shipping: addressSchema,
  billing: addressSchema,
  payment: z.object({
    method: z.enum(["cod", "partial_cod", "upi", "phonepe"]),
    status: z.enum(["pending", "partially_paid", "paid", "failed", "refunded"]),
    onlineAmount: safeMoney,
    codAmount: safeMoney,
  }),
  timeline: z
    .array(
      z.object({
        status: z.enum([
          "pending",
          "confirmed",
          "shipped",
          "delivered",
          "cancelled",
          "failed",
          "returned",
          "refunded",
        ]),
        timestamp: requiredText(100),
      }),
    )
    .max(100),
  items: z
    .array(
      z.object({
        variantSnapshot: z.object({
          sku: requiredText(200),
          name: requiredText(300),
          price: safeMoney,
          attributes: z.record(z.string().max(100), z.string().max(500)),
          imageUrl: optionalText(2_048),
        }),
        quantity: z.number().int().min(1).max(100),
        subtotal: safeMoney,
        customization: z
          .object({
            text: optionalText(5_000),
            image: optionalText(2_048),
            spotifyLink: optionalText(2_048),
          })
          .optional(),
      }),
    )
    .min(1)
    .max(100),
  createdAt: requiredText(100),
  updatedAt: requiredText(100),
});

const payloadSchema = z.object({ order: orderSchema });

function secretsMatch(provided: string | null, expected: string): boolean {
  if (!provided) return false;

  const providedBuffer = Buffer.from(provided);
  const expectedBuffer = Buffer.from(expected);
  return (
    providedBuffer.length === expectedBuffer.length &&
    timingSafeEqual(providedBuffer, expectedBuffer)
  );
}

async function sendCustomerMail(
  order: OrderResponse,
  customer: NormalizedCustomer,
): Promise<void> {
  if (!customer.email) return;

  await getEmailTransporter().sendMail({
    from: getEmailSender(),
    to: customer.email,
    subject: CUSTOMER_EMAIL_SUBJECT,
    html: createCustomerEmailHtml(order, customer, getEmailSiteUrl()),
  });
  console.log("Customer email sent");
}


async function sendAdminMail(
  customer: NormalizedCustomer,
  order: OrderResponse
): Promise<void> {
  await getEmailTransporter().sendMail({
    from: getEmailSender(),
    to: getAdminAccount(),
    subject: ADMIN_EMAIL_SUBJECT,
    text: createAdminEmailText(order, customer),
  });
  console.log("Admin email sent");
}


export async function POST(request: Request) {
  const expectedSecret = getEmailTriggerSecret();
  if (!expectedSecret) {
    console.error("Order email trigger is not configured on the server.");
    return NextResponse.json(
      { success: false },
      { status: 503, headers: { "Cache-Control": "no-store" } },
    );
  }

  if (!secretsMatch(request.headers.get("x-email-secret"), expectedSecret)) {
    return NextResponse.json(
      { success: false },
      { status: 401, headers: { "Cache-Control": "no-store" } },
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { success: false },
      { status: 400, headers: { "Cache-Control": "no-store" } },
    );
  }

  const parsed = payloadSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { success: false },
      { status: 400, headers: { "Cache-Control": "no-store" } },
    );
  }

  const { order } = parsed.data;
  const normalizedCustomer: NormalizedCustomer = {
    name:
      order.customer?.customerName?.trim() ||
      order.shipping.fullName.trim() ||
      "Customer",
    email:
      order.customer?.guestEmail?.trim() ||
      order.shipping.email?.trim() ||
      order.billing.email?.trim() ||
      null,
    phone:
      order.customer?.guestPhone?.trim() || order.shipping.phone.trim() || "",
  };

  console.log("Email trigger", {
    customerName: normalizedCustomer.name,
    customerEmail: normalizedCustomer.email,
    orderNumber: order.orderNumber,
  });
  console.log("Email order summary", {
    orderNumber: order.orderNumber,
    items: order.items.length,
    subtotal: order.pricing.subtotal,
    shipping: order.pricing.shippingFee,
    discount: order.pricing.discount,
    grandTotal: order.pricing.grandTotal,
  });
  console.log("First rendered item", order.items[0]);

  const results = await Promise.allSettled([
    sendCustomerMail(order, normalizedCustomer),
    sendAdminMail(normalizedCustomer, order),
  ]);

  results.forEach((result, index) => {
    if (result.status === "rejected") {
      const recipient = index === 0 ? "customer" : "admin";
      console.error(
        `Order ${order.orderNumber}: ${recipient} email failed`,
        result.reason,
      );
    }
  });

  return NextResponse.json(
    { success: true },
    { headers: { "Cache-Control": "no-store" } },
  );
}
