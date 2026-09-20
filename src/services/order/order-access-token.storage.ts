export const ORDER_ACCESS_TOKEN_STORAGE_KEY = "hhk-order-access-token";

export const orderAccessTokenStorage = {
  get(): string | null {
    if (typeof window === "undefined") return null;
    try {
      return window.localStorage.getItem(ORDER_ACCESS_TOKEN_STORAGE_KEY);
    } catch {
      return null;
    }
  },
  set(token: string): void {
    if (typeof window === "undefined" || !token) return;
    try {
      window.localStorage.setItem(ORDER_ACCESS_TOKEN_STORAGE_KEY, token);
    } catch {
      /* Storage can be unavailable. */
    }
  },
  clear(expectedToken?: string): void {
    if (typeof window === "undefined") return;
    try {
      if (
        expectedToken &&
        window.localStorage.getItem(ORDER_ACCESS_TOKEN_STORAGE_KEY) !==
          expectedToken
      )
        return;
      window.localStorage.removeItem(ORDER_ACCESS_TOKEN_STORAGE_KEY);
    } catch {
      /* Cleanup is best effort. */
    }
  },
};
