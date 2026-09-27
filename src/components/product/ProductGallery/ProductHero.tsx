"use client";

import { useEffect, useRef, useState } from "react";
import toast from "react-hot-toast";
import type { Product, ProductVariant } from "@/types";
import {
  CUSTOMIZATION_CLEARED_EVENT,
  emptyProductCustomization,
  readProductCustomization,
  productCustomizationKey,
  type StoredProductCustomization,
} from "@/features/products";
import { ProductInfo } from "../ProductInfo/ProductInfo";
import { ProductGallery } from "./ProductGallery";
import { getSelectableVariants } from "@/lib/product";
import { productToAnalyticsItem } from "@/lib/analytics";
import { ProductViewTracker } from "@/components/analytics/EcommerceTrackers";

export function ProductHero({ product }: { product: Product }) {
  const productId = product._id;
  const activeVariants = getSelectableVariants(product.variants);
  const firstVariant = activeVariants[0];
  const [customization, setCustomization] =
    useState<StoredProductCustomization>({
      ...emptyProductCustomization,
      selectedVariantSku: firstVariant?.sku ?? "",
    });
  const [restored, setRestored] = useState(false);
  const [preparingImages, setPreparingImages] = useState(false);
  const cleared = useRef(false);
  const restoredProductId = useRef<string | null>(null);
  const variant =
    activeVariants.find(
      (item) => item.sku === customization.selectedVariantSku,
    ) ?? firstVariant;

  useEffect(() => {
    const onCleared = (event: Event) => {
      if (!(event instanceof CustomEvent) || event.detail !== productId) return;
      cleared.current = true;
      setCustomization((current) => ({
        ...emptyProductCustomization,
        selectedVariantSku: current.selectedVariantSku,
      }));
    };
    window.addEventListener(CUSTOMIZATION_CLEARED_EVENT, onCleared);
    return () =>
      window.removeEventListener(CUSTOMIZATION_CLEARED_EVENT, onCleared);
  }, [productId]);

  useEffect(() => {
    if (restoredProductId.current === productId) return;
    restoredProductId.current = productId;
    const stored = readProductCustomization(productId, product.productId);
    const selectable = getSelectableVariants(product.variants);
    const restoredVariant =
      selectable.find((item) => item.sku === stored.selectedVariantSku) ??
      firstVariant;
    // Restoring an external browser store necessarily updates client state after hydration.
    setCustomization({
      ...stored,
      selectedVariantSku: restoredVariant?.sku ?? "",
    });
    setRestored(true);
  }, [product, productId, firstVariant]);

  useEffect(() => {
    if (!restored) return;
    if (cleared.current) return;
    try {
      // The shared writer persists ID selection; this PDP still uses the API's SKU.
      localStorage.setItem(
        productCustomizationKey(productId),
        JSON.stringify({
          ...customization,
          selectedVariantSku: variant?.sku ?? "",
        }),
      );
    } catch (error) {
      toast.error(
        error instanceof Error
          ? error.message
          : "Your customization could not be saved.",
        { id: "customization-storage" },
      );
    }
  }, [customization, productId, restored, variant?.sku]);

  const selectVariant = (next: ProductVariant) => {
    cleared.current = false;
    setCustomization((current) => ({
      ...current,
      selectedVariantSku: next.sku,
    }));
  };

  return (
    <>
      <ProductViewTracker item={productToAnalyticsItem(product, { variant })} />
      <div className="grid gap-10 lg:grid-cols-[minmax(0,1.15fr)_minmax(22rem,.85fr)] lg:gap-16 xl:gap-24">
        <ProductGallery
          images={product.images}
          name={product.name}
          variantImage={variant?.imageUrl}
          variantKey={variant?.sku}
        />
        <ProductInfo
          product={product}
          selectedVariant={variant}
          onVariantChange={selectVariant}
          customization={customization}
          onCustomizationChange={(update) => {
            cleared.current = false;
            setCustomization(update);
          }}
          ready={restored}
          preparingImages={preparingImages}
          onPreparingChange={setPreparingImages}
        />
      </div>
    </>
  );
}
