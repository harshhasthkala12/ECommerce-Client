"use client";

import type { ReactNode } from "react";
import { Toaster } from "react-hot-toast";
import dynamic from "next/dynamic";

import { StoreProvider } from "@/store";
import { CartDrawer } from "@/features/cart/components/CartDrawer";
import { AuthProvider } from "@/features/auth";
import { WishlistSync } from "@/features/wishlist/WishlistSync";

import { QueryProvider } from "./QueryProvider";

const CheckoutModal = dynamic(
  () => import("@/features/checkout").then((module) => module.CheckoutModal),
  { ssr: false },
);

interface AppProvidersProps {
  children: ReactNode;
}

export function AppProviders({ children }: AppProvidersProps) {
  return (
    <StoreProvider>
      <AuthProvider>
        <WishlistSync />
        <QueryProvider>
          {children}
          <CartDrawer />
          <CheckoutModal />
          <Toaster position="top-right" />
        </QueryProvider>
      </AuthProvider>
    </StoreProvider>
  );
}
