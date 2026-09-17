"use client";

import { Heart } from "lucide-react";
import toast from "react-hot-toast";
import { useSyncExternalStore } from "react";

import { useAuthStatus } from "@/features/auth/store/auth-hooks";
import { useAppDispatch } from "@/hooks/redux";
import { cn } from "@/utils/cn";
import { useWishlistProductIds } from "./store/wishlist-hooks";
import { toggleWishlistProduct } from "./store/wishlist-slice";

const subscribeHydration = () => () => {};
const clientHydrated = () => true;
const serverHydrated = () => false;

export function ProductWishlistButton({
  productId,
  name,
  className,
  iconClassName,
}: {
  productId: string;
  name: string;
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
  const saved = useWishlistProductIds().includes(productId);
  const isSaved = hydrated && status === "authenticated" && saved;

  const toggle = () => {
    if (status === "idle") return;
    if (status !== "authenticated") {
      toast.custom(
        (notification) => (
          <div
            role="status"
            aria-live="polite"
            aria-atomic="true"
            className={cn(
              "glass text-foreground shadow-dropdown flex w-full max-w-sm items-center gap-3 rounded-xl px-5 py-4 text-sm",
              notification.visible
                ? "animate-fade-down"
                : "animate-[fade-down_200ms_ease-in_reverse_both]",
            )}
          >
            <Heart
              aria-hidden
              className="text-primary size-5 shrink-0 fill-current"
            />
            <span>
              Please log in first to add this product to your wishlist.
            </span>
          </div>
        ),
        {
          id: "wishlist-login",
          position: "top-center",
          duration: 3000,
          removeDelay: 200,
        },
      );
      return;
    }
    dispatch(toggleWishlistProduct(productId));
  };

  return (
    <button
      type="button"
      onClick={toggle}
      disabled={!hydrated || status === "idle"}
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
