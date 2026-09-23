"use client";

import Link from "next/link";
import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import {
  ArrowRight,
  LoaderCircle,
  LogOut,
  Package,
  Phone,
  UserRound,
} from "lucide-react";
import { useAuth } from "@/features/auth";
import { OrderHistory, formatOrderDate } from "@/features/orders";
import { customerService } from "@/services/customer";
import { getMyOrders } from "@/services/order/customerOrders";

export function ProfileView() {
  const router = useRouter();
  const { isAuthenticated, loading, logout, user } = useAuth();
  const profile = useQuery({
    queryKey: ["customer", "me"],
    queryFn: ({ signal }) => customerService.getMe({ signal }),
    enabled: isAuthenticated,
    retry: 1,
  });
  const orders = useQuery({
    queryKey: ["customer", "me", "orders"],
    queryFn: getMyOrders,
    enabled: isAuthenticated,
    retry: 1,
  });

  useEffect(() => {
    if (!loading && !isAuthenticated) router.replace("/auth");
  }, [isAuthenticated, loading, router]);

  if (
    loading ||
    (isAuthenticated && profile.isPending) ||
    (!isAuthenticated && !profile.isError)
  ) {
    return (
      <div className="center min-h-80" role="status">
        <LoaderCircle
          aria-hidden
          className="text-primary size-6 animate-spin"
        />
        <span className="sr-only">Loading profile</span>
      </div>
    );
  }

  if (profile.isError) {
    return (
      <div className="card mx-auto max-w-lg text-center">
        <p className="font-display text-3xl">We could not load your profile.</p>
        <p className="text-muted-foreground mt-3 text-sm">
          Please check your connection and try again.
        </p>
        <button
          type="button"
          onClick={() => void profile.refetch()}
          className="button-base bg-foreground text-background mt-6 rounded-full"
        >
          Try again
        </button>
      </div>
    );
  }

  const customer = profile.data;
  const fullName = customer?.fullName || user?.fullName || "Customer";
  const phoneNumber = customer?.phoneNumber || user?.phoneNumber || "—";
  const sortedOrders = [...(orders.data ?? [])].sort((first, second) => {
    const firstDate = Date.parse(first.createdAt);
    const secondDate = Date.parse(second.createdAt);
    const firstTimestamp = Number.isNaN(firstDate) ? 0 : firstDate;
    const secondTimestamp = Number.isNaN(secondDate) ? 0 : secondDate;
    return secondTimestamp - firstTimestamp;
  });
  const latestOrder = sortedOrders[0];

  return (
    <div className="mx-auto w-full max-w-5xl">
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1.15fr)_minmax(20rem,0.85fr)]">
        <div className="card overflow-hidden p-0">
          <div className="bg-muted border-border border-b p-6 sm:p-9">
            <div className="bg-surface center shadow-soft size-14 rounded-full">
              <UserRound aria-hidden className="text-primary size-6" />
            </div>
            <p className="text-primary mt-6 text-xs font-semibold tracking-[0.18em] uppercase">
              My account
            </p>
            <h1 className="font-display mt-2 text-4xl sm:text-5xl">
              {fullName}
            </h1>
          </div>
          <dl className="p-6 sm:p-9">
            <div className="flex items-center gap-4">
              <Phone aria-hidden className="text-muted-foreground size-5" />
              <div>
                <dt className="text-muted-foreground text-xs tracking-wider uppercase">
                  Phone Number
                </dt>
                <dd className="mt-1 font-medium">{phoneNumber}</dd>
              </div>
            </div>
          </dl>
        </div>

        <section
          className="card flex flex-col"
          aria-labelledby="orders-summary-title"
        >
          <div className="flex items-start justify-between gap-4">
            <div>
              <p className="text-primary text-xs font-semibold tracking-[0.18em] uppercase">
                Orders
              </p>
              <h2
                id="orders-summary-title"
                className="font-display mt-2 text-3xl"
              >
                Order Summary
              </h2>
            </div>
            <span className="bg-muted text-primary center size-12 shrink-0 rounded-full">
              <Package aria-hidden className="size-5" />
            </span>
          </div>

          {orders.isPending ? (
            <div className="center min-h-36 flex-1" role="status">
              <LoaderCircle
                aria-hidden
                className="text-primary size-5 animate-spin"
              />
              <span className="sr-only">Loading orders</span>
            </div>
          ) : orders.isError ? (
            <div className="flex min-h-36 flex-1 flex-col justify-center">
              <p className="font-medium">We could not load your orders.</p>
              <p className="text-muted-foreground mt-1 text-sm">
                Please check your connection and try again.
              </p>
              <button
                type="button"
                onClick={() => void orders.refetch()}
                className="text-primary mt-3 w-fit text-sm font-semibold hover:underline"
              >
                Try again
              </button>
            </div>
          ) : (
            <dl className="mt-7 grid flex-1 grid-cols-2 gap-5">
              <div className="col-span-2">
                <dt className="text-muted-foreground text-xs tracking-wider uppercase">
                  Total Orders
                </dt>
                <dd className="font-display mt-1 text-4xl">
                  {sortedOrders.length}
                </dd>
              </div>
              <div>
                <dt className="text-muted-foreground text-xs tracking-wider uppercase">
                  Latest Order
                </dt>
                <dd className="mt-1 truncate text-sm font-semibold">
                  {latestOrder?.orderNumber ?? "—"}
                </dd>
              </div>
              <div>
                <dt className="text-muted-foreground text-xs tracking-wider uppercase">
                  Latest Date
                </dt>
                <dd className="mt-1 text-sm font-semibold">
                  {latestOrder ? formatOrderDate(latestOrder.createdAt) : "—"}
                </dd>
              </div>
            </dl>
          )}

          <Link
            href="#order-history"
            className="button-base bg-foreground text-background mt-6 w-full rounded-full"
          >
            View All
            <ArrowRight aria-hidden className="size-4" />
          </Link>
        </section>
      </div>

      <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:justify-between">
        <Link
          href="/products"
          className="button-base border-border bg-surface rounded-full border"
        >
          Continue shopping
        </Link>
        <button
          type="button"
          onClick={() =>
            void logout().then(() => {
              router.replace("/");
              router.refresh();
            })
          }
          className="button-base bg-foreground text-background rounded-full"
        >
          <LogOut aria-hidden className="size-4" />
          Logout
        </button>
      </div>

      <section id="order-history" className="mt-12 scroll-mt-32 sm:mt-16">
        <div className="mb-6">
          <p className="text-primary text-xs font-semibold tracking-[0.18em] uppercase">
            Your purchases
          </p>
          <h2 className="font-display mt-2 text-3xl sm:text-4xl">
            Order History
          </h2>
        </div>

        {orders.isPending ? (
          <div className="space-y-4" aria-label="Loading order history">
            {[0, 1].map((item) => (
              <div key={item} className="card animate-pulse" aria-hidden="true">
                <div className="bg-muted h-4 w-40 rounded" />
                <div className="bg-muted mt-3 h-3 w-28 rounded" />
                <div className="bg-muted mt-6 h-16 rounded-xl" />
              </div>
            ))}
          </div>
        ) : orders.isError ? (
          <div className="card py-10 text-center">
            <p className="font-semibold">
              We could not load your order history.
            </p>
            <p className="text-muted-foreground mt-2 text-sm">
              Please check your connection and try again.
            </p>
            <button
              type="button"
              onClick={() => void orders.refetch()}
              className="button-base bg-foreground text-background mt-5 w-full rounded-full sm:w-auto"
            >
              Try again
            </button>
          </div>
        ) : (
          <OrderHistory orders={sortedOrders} />
        )}
      </section>
    </div>
  );
}
