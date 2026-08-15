"use client";

import { useState } from "react";
import type { Product, ProductVariant } from "@/types";
import { ProductInfo } from "../ProductInfo/ProductInfo";
import { ProductGallery } from "./ProductGallery";

export function ProductHero({ product }: { product: Product }) {
  const [variant, setVariant] = useState<ProductVariant>();
  return (
    <div className="grid gap-10 lg:grid-cols-[minmax(0,1.15fr)_minmax(22rem,.85fr)] lg:gap-16 xl:gap-24">
      <ProductGallery
        key={variant?.sku ?? "default"}
        images={product.images}
        name={product.name}
        variantImage={variant?.imageUrl}
      />
      <ProductInfo
        product={product}
        selectedVariant={variant}
        onVariantChange={setVariant}
      />
    </div>
  );
}
