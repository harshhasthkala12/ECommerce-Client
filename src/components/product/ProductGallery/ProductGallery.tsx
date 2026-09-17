"use client";

import Image from "next/image";
import { useMemo, useRef, useState } from "react";
import type { ProductImage } from "@/types";
import { sortProductImages } from "@/types/product";

export function ProductGallery({
  images,
  name,
  variantImage,
  variantKey,
}: {
  images: ProductImage[];
  name: string;
  variantImage?: string;
  variantKey?: string;
}) {
  const sortedImages = useMemo(() => sortProductImages(images), [images]);
  const gallery = useMemo(
    () =>
      sortedImages.length || variantImage
        ? [
            ...(variantImage &&
            !sortedImages.some((image) => image.url === variantImage)
              ? [
                  {
                    url: variantImage,
                    altText: `${name} selected option`,
                    position: -1,
                  },
                ]
              : []),
            ...sortedImages,
          ]
        : [
            {
              url: "/images/utils/no-image.jpg",
              altText: `${name} placeholder`,
              position: 0,
            },
          ],
    [sortedImages, name, variantImage],
  );
  const [selection, setSelection] = useState({
    variantKey,
    variantImage,
    url: variantImage || gallery[0].url,
  });
  const sameVariant =
    selection.variantKey === variantKey &&
    selection.variantImage === variantImage;
  // Reset before committing the new option, including returning to a previously
  // viewed SKU. Otherwise its old thumbnail can override the newly selected image.
  if (!sameVariant) {
    setSelection({
      variantKey,
      variantImage,
      url: variantImage || gallery[0].url,
    });
  }
  const activeUrl =
    sameVariant && gallery.some((image) => image.url === selection.url)
      ? selection.url
      : variantImage || gallery[0].url;
  const active = Math.max(
    0,
    gallery.findIndex((image) => image.url === activeUrl),
  );
  const touchStart = useRef<number | null>(null);

  const select = (index: number) =>
    setSelection({
      variantKey,
      variantImage,
      url: gallery[Math.max(0, Math.min(index, gallery.length - 1))].url,
    });
  return (
    <section aria-label="Product images" className="min-w-0">
      <div className="bg-muted group relative aspect-[4/5] overflow-hidden rounded-2xl lg:aspect-square">
        {gallery.map((image, index) => (
          <Image
            key={image.url}
            src={image.url}
            alt={image.altText ?? `${name}, view ${index + 1}`}
            fill
            priority={image.url === activeUrl}
            sizes="(max-width: 1023px) 100vw, 56vw"
            className={`object-cover transition-[opacity,transform] duration-500 ${active === index ? "opacity-100 lg:group-hover:scale-[1.035]" : "pointer-events-none opacity-0"}`}
          />
        ))}
        <div
          onTouchStart={(event) => {
            touchStart.current = event.touches[0]?.clientX ?? null;
          }}
          onTouchEnd={(event) => {
            if (touchStart.current === null) return;
            const distance =
              (event.changedTouches[0]?.clientX ?? touchStart.current) -
              touchStart.current;
            if (Math.abs(distance) > 45)
              select(active + (distance < 0 ? 1 : -1));
            touchStart.current = null;
          }}
          className="absolute inset-0"
          aria-hidden
        />
        <p className="bg-surface/85 text-muted-foreground absolute right-3 bottom-3 rounded-full px-3 py-1 text-xs backdrop-blur-sm">
          {active + 1} / {gallery.length}
        </p>
      </div>
      {gallery.length > 1 ? (
        <div
          className="mt-3 flex gap-2 overflow-x-auto pb-1"
          role="tablist"
          aria-label="Choose product image"
        >
          {gallery.map((image, index) => (
            <button
              key={image.url}
              type="button"
              role="tab"
              aria-selected={active === index}
              aria-label={`Show image ${index + 1}`}
              onClick={() => select(index)}
              onKeyDown={(event) => {
                if (event.key === "ArrowRight") select(active + 1);
                if (event.key === "ArrowLeft") select(active - 1);
              }}
              className="border-border aria-selected:border-foreground relative size-16 shrink-0 overflow-hidden rounded-lg border-2 transition-colors sm:size-20"
            >
              <Image
                src={image.url}
                alt=""
                fill
                sizes="80px"
                className="object-cover"
              />
            </button>
          ))}
        </div>
      ) : null}
    </section>
  );
}
