import { Check } from "lucide-react";
import Link from "next/link";
import type { OrderCreateResponse } from "@/types";
import { productCurrency as money } from "@/lib/product";
import {
  getPaymentMethodLabel,
  getPaymentStatusLabel,
  normalizePaymentMethod,
} from "@/features/payment/payment-display";

export function CheckoutSuccess({
  result,
  close,
}: {
  result: OrderCreateResponse;
  close: () => void;
}) {
  const { order } = result;
  return (
    <div className="center flex-1 overflow-y-auto p-6 text-center">
      <div className="max-w-md">
        <span className="bg-success/10 text-success center mx-auto size-16 rounded-full">
          <Check className="size-8" />
        </span>
        <p className="text-primary mt-5 text-xs font-semibold tracking-widest uppercase">
          Order confirmed
        </p>
        <h3 className="font-display mt-2 text-4xl">
          Thank you for your order.
        </h3>
        <dl className="border-border mt-7 divide-y rounded-xl border text-left">
          <div className="flex justify-between p-4">
            <dt className="text-muted-foreground">Order number</dt>
            <dd className="font-semibold">{order.orderNumber}</dd>
          </div>
          {(
            [
              ["Subtotal", order.pricing.subtotal],
              ["Shipping", order.pricing.shippingFee],
              ["Discount", order.pricing.discount],
            ] as const
          ).map(([label, amount]) => (
            <div key={label} className="flex justify-between p-4">
              <dt className="text-muted-foreground">{label}</dt>
              <dd className="font-semibold">
                {label === "Shipping" && amount === 0
                  ? "FREE"
                  : `${label === "Discount" ? "−" : ""}${money.format(amount)}`}
              </dd>
            </div>
          ))}
          <div className="flex justify-between p-4">
            <dt className="text-muted-foreground">Grand total</dt>
            <dd className="font-semibold">
              {money.format(order.pricing.grandTotal)}
            </dd>
          </div>
          <div className="flex justify-between p-4">
            <dt className="text-muted-foreground">Payment</dt>
            <dd className="font-semibold">
              {getPaymentMethodLabel(order.payment.method)} ·{" "}
              {getPaymentStatusLabel(order.payment.status)}
            </dd>
          </div>
          {normalizePaymentMethod(order.payment.method) === "partial_cod" ? (
            <>
              <div className="flex justify-between p-4">
                <dt className="text-muted-foreground">Paid Online</dt>
                <dd className="font-semibold">
                  {money.format(order.payment.onlineAmount)}
                </dd>
              </div>
              <div className="flex justify-between p-4">
                <dt className="text-muted-foreground">Pay on Delivery</dt>
                <dd className="font-semibold">
                  {money.format(order.payment.codAmount)}
                </dd>
              </div>
            </>
          ) : null}
        </dl>
        <Link
          href="/products"
          onClick={close}
          className="button-base bg-primary text-primary-foreground mt-7 w-full rounded-full"
        >
          Continue shopping
        </Link>
      </div>
    </div>
  );
}
