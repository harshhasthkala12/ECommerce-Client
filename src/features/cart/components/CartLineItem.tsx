"use client";

import Image from "next/image";
import Link from "next/link";
import { Minus, Plus, Trash2 } from "lucide-react";
import { useAppDispatch } from "@/hooks";
import type { CartItem } from "@/types";
import { decrementQuantity, getCartItemKey, incrementQuantity, removeItem, CART_MAX_QUANTITY } from "../store/cart-slice";

const currency = new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 });

export function CartLineItem({ item, compact = false, onNavigate }: { item: CartItem; compact?: boolean; onNavigate?: () => void }) {
  const dispatch = useAppDispatch();
  const key = getCartItemKey(item);
  const price = item.selectedVariant?.price ?? item.product.price;
  const compare = item.selectedVariant?.compareAtPrice ?? item.product.compareAtPrice;
  const image = item.selectedVariant?.imageUrl ?? item.product.image ?? "/images/utils/no-image.jpg";

  return (
    <article className={`grid grid-cols-[5.5rem_1fr] gap-4 ${compact ? "py-4" : "py-6 sm:grid-cols-[7rem_1fr]"}`}>
      <Link href={`/products/${item.product.slug}`} onClick={onNavigate} className="bg-muted relative aspect-square overflow-hidden rounded-xl">
        <Image src={image} alt="" fill sizes={compact ? "88px" : "112px"} className="object-cover" />
      </Link>
      <div className="min-w-0">
        <div className="flex items-start justify-between gap-3">
          <div>
            <Link href={`/products/${item.product.slug}`} onClick={onNavigate} className="font-medium hover:underline">{item.product.name}</Link>
            {item.selectedVariant ? (
              <p className="text-muted-foreground mt-1 text-xs">
                {Object.entries(item.selectedVariant.attributes).map(([name, value]) => `${name}: ${value}`).join(" · ") || item.selectedVariant.name}
              </p>
            ) : null}
          </div>
          <button type="button" onClick={() => dispatch(removeItem(key))} aria-label={`Remove ${item.product.name}`} className="text-muted-foreground hover:text-danger -mt-2 -mr-2 flex size-11 shrink-0 items-center justify-center rounded-full transition-colors">
            <Trash2 aria-hidden className="size-4" />
          </button>
        </div>
        <div className="mt-3 flex flex-wrap items-end justify-between gap-3">
          <div className="border-border flex h-10 items-center rounded-full border" aria-label={`Quantity for ${item.product.name}`}>
            <button type="button" onClick={() => dispatch(decrementQuantity(key))} aria-label="Decrease quantity" className="center size-10 rounded-full"><Minus aria-hidden className="size-3.5" /></button>
            <span className="w-7 text-center text-sm tabular-nums" aria-live="polite">{item.quantity}</span>
            <button type="button" onClick={() => dispatch(incrementQuantity(key))} disabled={item.quantity >= CART_MAX_QUANTITY} aria-label="Increase quantity" className="center size-10 rounded-full"><Plus aria-hidden className="size-3.5" /></button>
          </div>
          <div className="text-right">
            <p className="font-semibold tabular-nums">{currency.format(price * item.quantity)}</p>
            {compare && compare > price ? <del className="text-muted-foreground text-xs">{currency.format(compare * item.quantity)}</del> : null}
          </div>
        </div>
      </div>
    </article>
  );
}
