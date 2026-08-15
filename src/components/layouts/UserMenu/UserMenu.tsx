"use client";

import Link from "next/link";
import { UserRound } from "lucide-react";
import { useAuthStatus } from "@/features/auth/store/auth-hooks";

export function UserMenu() {
  const isAuthenticated = useAuthStatus() === "authenticated";
  return (
    <Link
      href={isAuthenticated ? "/account" : "/login"}
      aria-label={
        isAuthenticated ? "Open account menu" : "Log in to your account"
      }
      className="group center text-foreground hover:bg-muted size-11 rounded-full transition-colors"
    >
      <UserRound aria-hidden="true" className="size-5" strokeWidth={1.7} />
      {/* Future role-aware guest, customer, and admin menus. */}
    </Link>
  );
}
