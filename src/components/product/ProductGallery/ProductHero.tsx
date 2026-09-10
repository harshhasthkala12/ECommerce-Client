"use client";

import { useEffect, useState } from "react";
import toast from "react-hot-toast";
import type { Product, ProductVariant } from "@/types";
import {
  CUSTOMIZATION_CLEARED_EVENT,
  emptyProductCustomization,
  readProductCustomization,
  writeProductCustomization,
  type StoredProductCustomization,
} from "@/features/products";
import { ProductInfo } from "../ProductInfo/ProductInfo";
import { ProductGallery } from "./ProductGallery";

export function ProductHero({ product }: { product: Product }) {
  const productId = product.productId || product._id;
  const firstVariant = product.variants.find((item) => item.isActive);
  const [variant, setVariant] = useState<ProductVariant | undefined>(
    firstVariant,
  );
  const [galleryImage, setGalleryImage] = useState(firstVariant?.imageUrl);
  const [customization, setCustomization] =
    useState<StoredProductCustomization>({
      ...emptyProductCustomization,
      selectedVariantSku: firstVariant?.sku ?? "",
    });
  const [restored, setRestored] = useState(false);

  useEffect(() => {
    const onCleared = (event: Event) => {
      if ((event as CustomEvent<string>).detail !== productId) return;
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
    const stored = readProductCustomization(productId);
    const restoredVariant =
      product.variants.find(
        (item) => item.isActive && item.sku === stored.selectedVariantSku,
      ) ?? firstVariant;
    // Restoring an external browser store necessarily updates client state after hydration.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setVariant(restoredVariant);
    if (restoredVariant?.imageUrl) setGalleryImage(restoredVariant.imageUrl);
    setCustomization({
      ...stored,
      selectedVariantSku: restoredVariant?.sku ?? "",
    });
    setRestored(true);
  }, [product, productId, firstVariant]);

  useEffect(() => {
    if (!restored) return;
    try {
      writeProductCustomization(productId, customization);
    } catch (error) {
      toast.error(
        error instanceof Error
          ? error.message
          : "Your customization could not be saved.",
        { id: "customization-storage" },
      );
    }
  }, [customization, productId, restored]);

  const selectVariant = (next: ProductVariant) => {
    setVariant(next);
    if (next.imageUrl) setGalleryImage(next.imageUrl);
    setCustomization((current) => ({
      ...current,
      selectedVariantSku: next.sku,
    }));
  };

  return (
    <div className="grid gap-10 lg:grid-cols-[minmax(0,1.15fr)_minmax(22rem,.85fr)] lg:gap-16 xl:gap-24">
      <ProductGallery
        key={galleryImage ?? "default"}
        images={product.images}
        name={product.name}
        variantImage={galleryImage}
      />
      <ProductInfo
        product={product}
        selectedVariant={variant}
        onVariantChange={selectVariant}
        customization={customization}
        onCustomizationChange={setCustomization}
      />
    </div>
  );
}
