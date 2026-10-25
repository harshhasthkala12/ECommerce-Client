import Image from "next/image";
import { productCurrency } from "@/lib/product";
import type { Hamper } from "@/types/hamper";

function getDiscountPercentage(price: number, compareAtPrice?: number) {
  if (!compareAtPrice || compareAtPrice <= price) return null;
  return Math.round(((compareAtPrice - price) / compareAtPrice) * 100);
}

export function HamperCard({
  hamper,
  priority = false,
}: {
  hamper: Hamper;
  priority?: boolean;
}) {
  const discount = getDiscountPercentage(
    hamper.pricing.price,
    hamper.pricing.compareAtPrice,
  );

  return (
    <article className="group flex min-w-0 flex-col">
      <div className="bg-muted relative aspect-[4/5] overflow-hidden rounded-xl">
        {hamper.image.url ? (
          <Image
            src={hamper.image.url}
            alt={hamper.image.altText ?? hamper.name}
            fill
            priority={priority}
            sizes="(max-width: 389px) 100vw, (max-width: 767px) 50vw, (max-width: 1279px) 33vw, 25vw"
            style={
              hamper.image.objectPosition
                ? { objectPosition: hamper.image.objectPosition }
                : undefined
            }
            className="object-cover transition-transform duration-500 group-hover:scale-[1.025] motion-reduce:transition-none"
          />
        ) : (
          <div className="center text-muted-foreground h-full p-6 text-center text-sm">
            Hamper image coming soon
          </div>
        )}

        {hamper.isFeatured ? (
          <span className="bg-surface text-foreground shadow-soft absolute top-3 left-3 rounded-full px-3 py-1 text-xs font-semibold">
            Featured
          </span>
        ) : null}

        {!hamper.isAvailable ? (
          <span className="bg-surface text-foreground shadow-soft absolute bottom-3 left-3 rounded-full px-3 py-1 text-xs font-semibold">
            Currently unavailable
          </span>
        ) : null}
      </div>

      <div className="flex flex-1 flex-col pt-4">
        <p className="text-primary text-[0.6875rem] font-semibold tracking-[0.14em] uppercase">
          Curated gift set
        </p>
        <h3 className="font-display mt-2 text-xl leading-tight text-balance sm:text-2xl">
          {hamper.name}
        </h3>
        <p className="text-muted-foreground mt-2 line-clamp-2 text-sm leading-6">
          {hamper.shortDescription}
        </p>
        <div className="mt-4 flex flex-wrap items-baseline gap-x-2 gap-y-1">
          <span className="text-foreground font-semibold">
            {productCurrency.format(hamper.pricing.price)}
          </span>
          {hamper.pricing.compareAtPrice ? (
            <span className="text-muted-foreground text-sm line-through">
              {productCurrency.format(hamper.pricing.compareAtPrice)}
            </span>
          ) : null}
          {discount ? (
            <span className="text-primary text-xs font-semibold">
              {discount}% off
            </span>
          ) : null}
        </div>
      </div>
    </article>
  );
}
