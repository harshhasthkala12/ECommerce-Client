import { configureStore } from "@reduxjs/toolkit";

import { authReducer } from "@/features/auth/store/auth-slice";
import { cartReducer } from "@/features/cart/store/cart-slice";
import { checkoutDraftReducer } from "@/features/checkout/store/checkout-slice";
import { paymentReducer } from "@/features/payment/store/payment.slice";
import { uiReducer } from "@/features/ui/store/ui-slice";
import { userPreferencesReducer } from "@/features/user/store/user-slice";
import { wishlistReducer } from "@/features/wishlist/store/wishlist-slice";

export function makeStore() {
  return configureStore({
    reducer: {
      auth: authReducer,
      cart: cartReducer,
      wishlist: wishlistReducer,
      preferences: userPreferencesReducer,
      checkoutDraft: checkoutDraftReducer,
      payment: paymentReducer,
      ui: uiReducer,
    },
    devTools: process.env.NODE_ENV !== "production",
  });
}

export type AppStore = ReturnType<typeof makeStore>;
export type RootState = ReturnType<AppStore["getState"]>;
export type AppDispatch = AppStore["dispatch"];
