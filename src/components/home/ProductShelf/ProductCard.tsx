import Image from "next/image";
import Link from "next/link";
import { Star } from "lucide-react";
import { ProductWishlistButton } from "@/features/wishlist/ProductWishlistButton";
import type { Product } from "@/types";
import { getDefaultCartVariant } from "@/features/cart";
import { getProductPrice, productCurrency as currency } from "@/lib/product";
import { sortProductImages } from "@/types/product";
import { productToAnalyticsItem } from "@/lib/analytics";

export function ProductCard({
  product,
  label,
  priority = false,
}: {
  product: Product;
  label?: string;
  priority?: boolean;
}) {
  const images = sortProductImages(product.images);
  const image = images[0];
  const hoverImage = images[1];
  const activeVariant = getDefaultCartVariant(product);
  const available = product.isAvailable && Boolean(activeVariant);
  const price = getProductPrice(product, activeVariant);
  return (
    <article className="group min-w-0">
      <div className="bg-muted relative aspect-[4/5] overflow-hidden rounded-xl">
        <Link
          href={`/products/${product.slug}`}
          aria-label={`View ${product.name}`}
          className="absolute inset-0 z-10"
        />
        {image ? (
          <Image
            src={image.url}
            alt={image.altText ?? product.name}
            fill
            priority={priority}
            sizes="(max-width: 389px) 100vw, (max-width: 767px) 50vw, (max-width: 1024px) 33vw, 25vw"
            className="object-cover transition-transform duration-500 group-hover:scale-[1.035]"
          />
        ) : (
          <div className="center text-small text-muted-foreground h-full p-8 text-center">
            Product image coming soon
          </div>
        )}
        {hoverImage ? (
          <Image
            src={hoverImage.url}
            alt={hoverImage.altText ?? product.name}
            fill
            sizes="(max-width: 389px) 100vw, (max-width: 767px) 50vw, (max-width: 1024px) 33vw, 25vw"
            className="object-cover opacity-0 transition-[opacity,transform] duration-500 group-hover:scale-[1.035] group-hover:opacity-100"
          />
        ) : null}
        {!available ? (
          <span className="bg-surface text-caption text-foreground shadow-soft absolute bottom-3 left-3 rounded-full px-3 py-1 font-semibold">
            Unavailable
          </span>
        ) : null}
        {label ? (
          <span className="bg-surface text-caption text-foreground shadow-soft absolute top-3 left-3 rounded-full px-3 py-1 font-semibold">
            {label}
          </span>
        ) : null}
        <div className="touch-hover-controls absolute top-2 right-2 z-20 flex translate-x-2 flex-col gap-2 opacity-0 transition-all group-focus-within:translate-x-0 group-focus-within:opacity-100 group-hover:translate-x-0 group-hover:opacity-100 sm:top-3 sm:right-3">
          <ProductWishlistButton
            productId={product._id}
            name={product.name}
            analyticsItem={productToAnalyticsItem(product, {
              variant: activeVariant,
            })}
            className="center bg-surface text-foreground shadow-soft hover:text-primary size-11 rounded-full"
            iconClassName="size-4"
          />
        </div>
      </div>
      <div className="pt-4">
        <h3 className="text-foreground mt-1 line-clamp-2 min-h-[3.2rem] font-medium">
          <Link
            href={`/products/${product.slug}`}
            className="inline-flex min-h-11 items-start py-1"
          >
            {product.name}
          </Link>
        </h3>
        <div className="flex items-center justify-between gap-2">
          <p className="text-small text-foreground flex min-w-0 flex-wrap items-center gap-2 font-semibold">
            <span>{currency.format(price)}</span>
          </p>
        </div>
        {product.ratings.average > 0 ? (
          <p
            className="text-muted-foreground mt-2 flex items-center gap-1 text-xs"
            aria-label={`${product.ratings.average.toFixed(1)} out of 5 stars`}
          >
            <Star aria-hidden className="fill-warning text-warning size-3.5" />
            <span>{product.ratings.average.toFixed(1)}</span>
            {product.reviewCount ? <span>({product.reviewCount})</span> : null}
          </p>
        ) : null}
      </div>
    </article>
  );
}
