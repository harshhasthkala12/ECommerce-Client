"use client";

import Link from "next/link";
import { useAppDispatch, useAppSelector } from "@/hooks";
import { setActiveModal } from "@/features/ui";
import { selectCartSavings, selectCartSubtotal } from "../store/cart-selectors";

const currency = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  maximumFractionDigits: 0,
});

export function CartSummary({
  drawer = false,
  onNavigate,
}: {
  drawer?: boolean;
  onNavigate?: () => void;
}) {
  const subtotal = useAppSelector(selectCartSubtotal);
  const savings = useAppSelector(selectCartSavings);
  const dispatch = useAppDispatch();
  const checkout = () => dispatch(setActiveModal("checkout"));
  return (
    <section
      aria-label="Order summary"
      className={
        drawer
          ? "border-border bg-surface border-t p-5"
          : "card h-fit lg:sticky lg:top-28"
      }
    >
      {!drawer ? (
        <h2 className="font-display text-2xl">Order summary</h2>
      ) : null}
      <dl className="mt-4 space-y-3 text-sm">
        <div className="flex justify-between gap-4">
          <dt className="text-muted-foreground">Subtotal</dt>
          <dd className="font-semibold tabular-nums">
            {currency.format(subtotal)}
          </dd>
        </div>
        {savings > 0 ? (
          <div className="text-success flex justify-between gap-4">
            <dt>You save</dt>
            <dd className="font-semibold">{currency.format(savings)}</dd>
          </div>
        ) : null}
      </dl>
      <p className="text-muted-foreground mt-4 text-xs">
        Shipping and taxes are calculated at checkout.
      </p>
      {drawer ? (
        <div className="mt-5 grid gap-2">
          <button
            type="button"
            onClick={checkout}
            className="button-base bg-primary text-primary-foreground w-full rounded-full"
          >
            Checkout
          </button>
          <Link
            href="/cart"
            onClick={onNavigate}
            className="button-base border-border w-full rounded-full border"
          >
            View bag
          </Link>
        </div>
      ) : (
        <button
          type="button"
          onClick={checkout}
          className="button-base bg-primary text-primary-foreground mt-6 w-full rounded-full"
        >
          Checkout
        </button>
      )}
    </section>
  );
}
