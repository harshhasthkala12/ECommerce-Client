"use client";

import { Heart } from "lucide-react";
import { useSyncExternalStore } from "react";
import { useRouter } from "next/navigation";

import { useAuthStatus } from "@/features/auth/store/auth-hooks";
import { useAppDispatch, useAppStore } from "@/hooks/redux";
import { cn } from "@/utils/cn";
import { useWishlistState, useWishlistError } from "./store/wishlist-hooks";
import { changeWishlist, loadWishlist } from "./store/wishlist-slice";
import { wishlistLoginUrl } from "./wishlist-login";
import {
  ANALYTICS_CURRENCY,
  productToAnalyticsItem,
  trackEcommerceEvent,
  type AnalyticsItem,
} from "@/lib/analytics";

const subscribeHydration = () => () => {};
const clientHydrated = () => true;
const serverHydrated = () => false;

export function ProductWishlistButton({
  productId,
  name,
  analyticsItem,
  className,
  iconClassName,
}: {
  productId: string;
  name: string;
  analyticsItem?: AnalyticsItem;
  className?: string;
  iconClassName?: string;
}) {
  const status = useAuthStatus();
  const hydrated = useSyncExternalStore(
    subscribeHydration,
    clientHydrated,
    serverHydrated,
  );
  const dispatch = useAppDispatch();
  const store = useAppStore();
  const router = useRouter();
  const handleError = useWishlistError();
  const wishlist = useWishlistState();
  const saved = wishlist.productIds.includes(productId);
  const isSaved = hydrated && status === "authenticated" && saved;

  const toggle = async () => {
    if (status === "idle") return;
    if (status !== "authenticated") {
      router.push(wishlistLoginUrl(productId));
      return;
    }
    const uid = store.getState().auth.user?.uid;
    if (wishlist.status === "error" || wishlist.status === "idle") {
      const loaded = await dispatch(loadWishlist());
      if (loadWishlist.rejected.match(loaded)) {
        if (store.getState().auth.user?.uid === uid && !loaded.meta.condition)
          await handleError(loaded.error, productId);
        return;
      }
    }
    if (store.getState().auth.user?.uid !== uid) return;
    const wasSaved = store.getState().wishlist.productIds.includes(productId);
    const result = await dispatch(
      changeWishlist({
        productId,
        saved: wasSaved,
      }),
    );
    if (changeWishlist.fulfilled.match(result) && !wasSaved) {
      const addedProduct = result.payload.find(
        (product) => product._id === productId,
      );
      const item =
        analyticsItem ??
        (addedProduct ? productToAnalyticsItem(addedProduct) : undefined);
      if (item)
        trackEcommerceEvent("add_to_wishlist", {
          currency: ANALYTICS_CURRENCY,
          value: item.price,
          items: [{ ...item, quantity: 1 }],
        });
    }
    if (
      changeWishlist.rejected.match(result) &&
      !result.meta.condition &&
      store.getState().auth.user?.uid === uid
    )
      await handleError(result.error, productId);
  };

  return (
    <button
      type="button"
      onClick={toggle}
      disabled={
        !hydrated ||
        status === "idle" ||
        wishlist.status === "loading" ||
        wishlist.status === "saving"
      }
      aria-busy={wishlist.status === "saving"}
      aria-label={
        isSaved ? `Remove ${name} from wishlist` : `Save ${name} to wishlist`
      }
      aria-pressed={isSaved}
      className={cn(
        "center hover:text-primary transition-[color,transform] active:scale-95 disabled:opacity-50",
        className,
      )}
    >
      <Heart
        aria-hidden
        className={cn(
          "size-5",
          isSaved && "text-primary fill-current",
          iconClassName,
        )}
      />
    </button>
  );
}
