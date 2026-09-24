"use client";

import Link from "next/link";
import { useState } from "react";
import { ChevronDown, Package } from "lucide-react";
import type { CustomerOrder } from "@/services/order/customerOrders";
import { cn } from "@/utils";
import { OrderDetails } from "./OrderDetails";
import {
  formatOrderDate,
  orderCurrencyFormatter,
  OrderStatusBadge,
} from "./order-display";

interface OrderHistoryProps {
  orders: CustomerOrder[];
}

export function OrderHistory({ orders }: OrderHistoryProps) {
  const [expandedOrder, setExpandedOrder] = useState<string | null>(null);

  if (!orders.length) {
    return (
      <div className="card py-12 text-center sm:py-16">
        <span className="bg-muted text-primary center mx-auto size-14 rounded-full">
          <Package aria-hidden className="size-6" />
        </span>
        <h3 className="font-display mt-5 text-3xl">No orders yet</h3>
        <p className="text-muted-foreground mx-auto mt-2 max-w-sm text-sm">
          When you place an order, you’ll be able to track it and see its
          details here.
        </p>
        <Link
          href="/products"
          className="button-base bg-primary text-primary-foreground mt-6 w-full rounded-full sm:w-auto"
        >
          Start Shopping
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {orders.map((order) => {
        const panelId = `order-${order.orderNumber}-details`;
        const isExpanded = expandedOrder === order.orderNumber;

        return (
          <article key={order.orderNumber} className="card overflow-hidden p-0">
            <div className="p-4 sm:p-6">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                <div>
                  <p className="text-muted-foreground text-xs tracking-wider uppercase">
                    Order number
                  </p>
                  <h3 className="mt-1 font-semibold">{order.orderNumber}</h3>
                  <time className="text-muted-foreground mt-1 block text-sm">
                    {formatOrderDate(order.createdAt)}
                  </time>
                </div>
                <OrderStatusBadge status={order.status} />
              </div>

              <dl className="border-border mt-5 grid grid-cols-2 gap-4 border-y py-4 sm:grid-cols-[1fr_1fr_auto] sm:items-center">
                <div>
                  <dt className="text-muted-foreground text-xs">Grand total</dt>
                  <dd className="mt-1 font-semibold tabular-nums">
                    {orderCurrencyFormatter.format(order.pricing.grandTotal)}
                  </dd>
                </div>
                <div>
                  <dt className="text-muted-foreground text-xs">Items</dt>
                  <dd className="mt-1 font-semibold">
                    {order.items.length}{" "}
                    {order.items.length === 1 ? "item" : "items"}
                  </dd>
                </div>
                <button
                  type="button"
                  aria-expanded={isExpanded}
                  aria-controls={panelId}
                  onClick={() =>
                    setExpandedOrder(isExpanded ? null : order.orderNumber)
                  }
                  className="button-base border-border col-span-2 w-full rounded-full border sm:col-span-1 sm:w-auto"
                >
                  {isExpanded ? "Hide Details" : "View Details"}
                  <ChevronDown
                    aria-hidden
                    className={cn(
                      "size-4 transition-transform",
                      isExpanded && "rotate-180",
                    )}
                  />
                </button>
              </dl>
            </div>
            {isExpanded ? (
              <div id={panelId}>
                <OrderDetails order={order} />
              </div>
            ) : null}
          </article>
        );
      })}
    </div>
  );
}
