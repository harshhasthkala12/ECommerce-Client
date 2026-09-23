import Image from "next/image";
import { ImageIcon } from "lucide-react";
import type {
  CustomerOrder,
  CustomerOrderItem,
} from "@/services/order/customerOrders";
import {
  formatOrderDate,
  formatOrderLabel,
  orderCurrencyFormatter,
  OrderStatusBadge,
} from "./order-display";

function getItemDetails(item: CustomerOrderItem) {
  return {
    imageUrl: item.imageUrl ?? item.variantSnapshot?.imageUrl,
    name: item.name ?? item.variantSnapshot?.name ?? "Product",
    unitPrice: item.unitPrice ?? item.variantSnapshot?.price ?? 0,
  };
}

function ShippingAddress({ order }: { order: CustomerOrder }) {
  const address = order.shipping;
  const locality = [address.city, address.state, address.postalCode]
    .filter(Boolean)
    .join(", ");

  return (
    <address className="text-muted-foreground mt-4 text-sm leading-6 not-italic">
      <span className="text-foreground font-medium">{address.fullName}</span>
      <br />
      {address.addressLine1}
      {address.addressLine2 ? (
        <>
          <br />
          {address.addressLine2}
        </>
      ) : null}
      {address.landmark ? (
        <>
          <br />
          {address.landmark}
        </>
      ) : null}
      {locality ? (
        <>
          <br />
          {locality}
        </>
      ) : null}
      {address.country ? (
        <>
          <br />
          {address.country}
        </>
      ) : null}
      {address.phone ? (
        <>
          <br />
          {address.phone}
        </>
      ) : null}
    </address>
  );
}

export function OrderDetails({ order }: { order: CustomerOrder }) {
  return (
    <div className="border-border border-t px-4 py-6 sm:px-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <p className="text-muted-foreground text-xs tracking-wider uppercase">
            Order details
          </p>
          <h3 className="mt-1 text-lg font-semibold">{order.orderNumber}</h3>
          <p className="text-muted-foreground mt-1 text-sm">
            Placed on {formatOrderDate(order.createdAt)}
          </p>
        </div>
        <OrderStatusBadge status={order.status} />
      </div>

      <section
        className="mt-7"
        aria-labelledby={`${order.orderNumber}-products`}
      >
        <h4 id={`${order.orderNumber}-products`} className="font-semibold">
          Products
        </h4>
        <ul className="border-border mt-3 divide-y rounded-xl border">
          {order.items.map((item, index) => {
            const details = getItemDetails(item);
            return (
              <li
                key={`${details.name}-${index}`}
                className="grid grid-cols-[4rem_minmax(0,1fr)] gap-3 p-3 sm:gap-4 sm:p-4"
              >
                <div className="bg-muted relative size-16 overflow-hidden rounded-lg">
                  {details.imageUrl ? (
                    <Image
                      src={details.imageUrl}
                      alt=""
                      fill
                      sizes="64px"
                      className="object-cover"
                    />
                  ) : (
                    <span className="center text-muted-foreground h-full">
                      <ImageIcon aria-hidden className="size-5" />
                    </span>
                  )}
                </div>
                <div className="min-w-0 sm:flex sm:items-start sm:justify-between sm:gap-6">
                  <div>
                    <p className="font-medium">{details.name}</p>
                    <p className="text-muted-foreground mt-1 text-sm">
                      Qty {item.quantity} ×{" "}
                      {orderCurrencyFormatter.format(details.unitPrice)}
                    </p>
                  </div>
                  <p className="mt-2 font-semibold tabular-nums sm:mt-0">
                    {orderCurrencyFormatter.format(item.subtotal)}
                  </p>
                </div>
              </li>
            );
          })}
        </ul>
      </section>

      <div className="mt-7 grid gap-6 lg:grid-cols-2">
        <section className="bg-muted rounded-xl p-4 sm:p-5">
          <h4 className="font-semibold">Pricing summary</h4>
          <dl className="mt-4 space-y-3 text-sm">
            <div className="flex justify-between gap-4">
              <dt className="text-muted-foreground">Subtotal</dt>
              <dd className="font-medium tabular-nums">
                {orderCurrencyFormatter.format(order.pricing.subtotal)}
              </dd>
            </div>
            <div className="flex justify-between gap-4">
              <dt className="text-muted-foreground">Discount</dt>
              <dd className="font-medium tabular-nums">
                −{orderCurrencyFormatter.format(order.pricing.discount)}
              </dd>
            </div>
            <div className="flex justify-between gap-4">
              <dt className="text-muted-foreground">Shipping</dt>
              <dd className="font-medium tabular-nums">
                {orderCurrencyFormatter.format(order.pricing.shippingFee)}
              </dd>
            </div>
            <div className="border-border flex justify-between gap-4 border-t pt-3">
              <dt className="font-semibold">Grand total</dt>
              <dd className="font-semibold tabular-nums">
                {orderCurrencyFormatter.format(order.pricing.grandTotal)}
              </dd>
            </div>
          </dl>
        </section>

        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-1">
          <section>
            <h4 className="font-semibold">Shipping address</h4>
            <ShippingAddress order={order} />
          </section>
          <section>
            <h4 className="font-semibold">Payment</h4>
            <dl className="mt-4 grid grid-cols-[auto_1fr] gap-x-5 gap-y-2 text-sm">
              <dt className="text-muted-foreground">Method</dt>
              <dd className="font-medium">
                {formatOrderLabel(order.payment.method)}
              </dd>
              <dt className="text-muted-foreground">Status</dt>
              <dd className="font-medium">
                {formatOrderLabel(order.payment.status)}
              </dd>
            </dl>
          </section>
        </div>
      </div>

      <section className="mt-7">
        <h4 className="font-semibold">Timeline</h4>
        {order.timeline.length ? (
          <ol className="border-border mt-4 ml-2 space-y-5 border-l pl-6">
            {order.timeline.map((event, index) => (
              <li
                key={`${event.status}-${event.timestamp}-${index}`}
                className="relative"
              >
                <span className="bg-primary ring-card absolute top-1.5 -left-[1.78rem] size-2.5 rounded-full ring-4" />
                <p className="text-sm font-medium">
                  {formatOrderLabel(event.status)}
                </p>
                <time className="text-muted-foreground mt-0.5 block text-xs">
                  {formatOrderDate(event.timestamp)}
                </time>
              </li>
            ))}
          </ol>
        ) : (
          <p className="text-muted-foreground mt-3 text-sm">
            No timeline updates yet.
          </p>
        )}
      </section>
    </div>
  );
}
