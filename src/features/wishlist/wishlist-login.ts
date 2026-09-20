const INTENT_KEY = "wishlist-login-product";

export function wishlistLoginUrl(productId?: string) {
  if (productId) {
    try {
      sessionStorage.setItem(INTENT_KEY, productId);
    } catch {
      /* Return and retry if storage is unavailable. */
    }
  }
  const returnTo = window.location.pathname + window.location.search;
  return `/auth?returnTo=${encodeURIComponent(returnTo)}`;
}

export function takeWishlistLoginProduct() {
  try {
    const productId = sessionStorage.getItem(INTENT_KEY);
    sessionStorage.removeItem(INTENT_KEY);
    return productId;
  } catch {
    return null;
  }
}

export function authReturnTo() {
  const value = new URLSearchParams(window.location.search).get("returnTo");
  if (
    !value ||
    !value.startsWith("/") ||
    value.startsWith("//") ||
    value.includes("\\")
  )
    return "/profile";
  const target = new URL(value, window.location.origin);
  return target.origin === window.location.origin && target.pathname !== "/auth"
    ? target.pathname + target.search + target.hash
    : "/profile";
}
