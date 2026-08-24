"use client";

import Link from "next/link";
import { Heart, LoaderCircle } from "lucide-react";
import { useAuth } from "@/features/auth";

export function WishlistView() {
  const { isAuthenticated, loading } = useAuth();

  if (loading) {
    return (
      <div className="center min-h-72" role="status">
        <LoaderCircle
          aria-hidden
          className="text-primary size-6 animate-spin"
        />
        <span className="sr-only">Loading wishlist</span>
      </div>
    );
  }

  return (
    <div className="card mx-auto max-w-xl px-6 py-14 text-center sm:px-10">
      <div className="bg-muted center mx-auto size-14 rounded-full">
        <Heart aria-hidden className="text-primary size-6" strokeWidth={1.5} />
      </div>
      <h1 className="font-display mt-7 text-4xl">Your wishlist</h1>
      <p className="text-muted-foreground mx-auto mt-4 max-w-sm text-sm leading-6">
        {isAuthenticated
          ? "Your saved pieces will appear here when wishlist features become available."
          : "Please log in to save items to your wishlist."}
      </p>
      <Link
        href={isAuthenticated ? "/products" : "/auth"}
        className="button-base bg-primary text-primary-foreground hover:bg-primary-hover mt-7 rounded-full px-6"
      >
        {isAuthenticated ? "Explore products" : "Login"}
      </Link>
    </div>
  );
}
