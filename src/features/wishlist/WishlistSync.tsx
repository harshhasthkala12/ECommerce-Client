"use client";

import { useEffect } from "react";
import { useAuth } from "@/features/auth/AuthProvider";
import { useAppDispatch, useAppStore } from "@/hooks/redux";
import { loadWishlist, changeWishlist } from "./store/wishlist-slice";
import { useWishlistError } from "./store/wishlist-hooks";
import { takeWishlistLoginProduct } from "./wishlist-login";
import {
  ANALYTICS_CURRENCY,
  productToAnalyticsItem,
  trackEcommerceEvent,
} from "@/lib/analytics";

export function WishlistSync() {
  const { user, isAuthenticated } = useAuth();
  const dispatch = useAppDispatch();
  const store = useAppStore();
  const handleError = useWishlistError();
  const uid = isAuthenticated ? user?.uid : null;

  useEffect(() => {
    if (!uid) return;
    void (async () => {
      const result = await dispatch(loadWishlist());
      if (!loadWishlist.fulfilled.match(result)) {
        if (!result.meta.condition && store.getState().auth.user?.uid === uid)
          await handleError(result.error);
        return;
      }
      if (store.getState().auth.user?.uid !== uid) return;
      const productId = takeWishlistLoginProduct();
      if (
        productId &&
        !store.getState().wishlist.productIds.includes(productId)
      ) {
        const changed = await dispatch(
          changeWishlist({ productId, saved: false }),
        );
        if (changeWishlist.fulfilled.match(changed)) {
          const addedProduct = changed.payload.find(
            (product) => product._id === productId,
          );
          if (addedProduct) {
            const item = productToAnalyticsItem(addedProduct);
            trackEcommerceEvent("add_to_wishlist", {
              currency: ANALYTICS_CURRENCY,
              value: item.price,
              items: [{ ...item, quantity: 1 }],
            });
          }
        }
        if (
          changeWishlist.rejected.match(changed) &&
          !changed.meta.condition &&
          store.getState().auth.user?.uid === uid
        )
          await handleError(changed.error, productId);
      }
    })();
  }, [dispatch, uid, store, handleError]);
  return null;
}
