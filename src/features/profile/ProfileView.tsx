"use client";

import Link from "next/link";
import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { LoaderCircle, LogOut, Phone, UserRound } from "lucide-react";
import { useAuth } from "@/features/auth";
import { customerService } from "@/services/customer";

export function ProfileView() {
  const router = useRouter();
  const { isAuthenticated, loading, logout, user } = useAuth();
  const profile = useQuery({
    queryKey: ["customer", "me"],
    queryFn: ({ signal }) => customerService.getMe({ signal }),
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

  return (
    <div className="mx-auto w-full max-w-2xl">
      <div className="card overflow-hidden p-0">
        <div className="bg-muted border-border border-b p-6 sm:p-9">
          <div className="bg-surface center shadow-soft size-14 rounded-full">
            <UserRound aria-hidden className="text-primary size-6" />
          </div>
          <p className="text-primary mt-6 text-xs font-semibold tracking-[0.18em] uppercase">
            My account
          </p>
          <h1 className="font-display mt-2 text-4xl sm:text-5xl">{fullName}</h1>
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
    </div>
  );
}
