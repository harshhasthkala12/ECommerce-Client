"use client";

import Link from "next/link";
import { Heart, LoaderCircle } from "lucide-react";
import { useAuth } from "@/features/auth";
import { ProductCard } from "@/components/home/ProductShelf/ProductCard";
import { useAppDispatch } from "@/hooks/redux";
import { useWishlistState, useWishlistError } from "./store/wishlist-hooks";
import { loadWishlist } from "./store/wishlist-slice";

export function WishlistView() {
  const { isAuthenticated, loading } = useAuth();
  const wishlist = useWishlistState();
  const dispatch = useAppDispatch();
  const handleError = useWishlistError();

  if (
    loading ||
    (isAuthenticated &&
      (wishlist.status === "idle" || wishlist.status === "loading"))
  ) {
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

  if (isAuthenticated && wishlist.status === "error") {
    return (
      <div className="card mx-auto max-w-xl px-6 py-14 text-center">
        <p role="alert">{wishlist.error}</p>
        <button
          type="button"
          className="button-base mt-7"
          onClick={async () => {
            const result = await dispatch(loadWishlist());
            if (loadWishlist.rejected.match(result) && !result.meta.condition)
              await handleError(result.error);
          }}
        >
          Try again
        </button>
      </div>
    );
  }

  if (isAuthenticated && wishlist.products.length) {
    return (
      <section aria-labelledby="wishlist-title">
        <h1 id="wishlist-title" className="font-display mb-8 text-4xl">
          Your wishlist
        </h1>
        <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
          {wishlist.products.map((product) => (
            <ProductCard key={product._id} product={product} />
          ))}
        </div>
        {wishlist.error ? (
          <p role="alert" className="mt-6">
            {wishlist.error}
          </p>
        ) : null}
      </section>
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
          ? "You haven't saved any pieces yet. Explore products to find your favourites."
          : "Please log in to save items to your wishlist."}
      </p>
      <Link
        href={isAuthenticated ? "/products" : "/auth?returnTo=%2Fwishlist"}
        className="button-base bg-primary text-primary-foreground hover:bg-primary-hover mt-7 rounded-full px-6"
      >
        {isAuthenticated ? "Explore products" : "Login"}
      </Link>
    </div>
  );
}
