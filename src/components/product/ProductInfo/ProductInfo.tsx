"use client";

import { Star } from "lucide-react";
import { useMemo, useState, type Dispatch, type SetStateAction } from "react";
import toast from "react-hot-toast";

import { addItem, cartReducer, selectCartState } from "@/features/cart";
import { writeCartStorage } from "@/features/cart/store/cart-storage";
import { setActiveModal } from "@/features/ui";
import { useAppDispatch, useAppSelector } from "@/hooks/redux";
import type { CartItem, Product, ProductVariant } from "@/types";
import type { StoredProductCustomization } from "@/features/products";
import {
  clearProductCustomization,
  emptyProductCustomization,
  isSpotifyLink,
} from "@/features/products";

import { Availability } from "../Availability/Availability";
import { Price } from "../Price/Price";
import { StickyMobileCTA } from "../StickyMobileCTA/StickyMobileCTA";
import { VariantSelector } from "../VariantSelector/VariantSelector";
import { CustomizationInputs } from "../Customization/CustomizationInputs";
import { ShareButton } from "../ShareButton/ShareButton";
import { ProductWishlistButton } from "@/features/wishlist/ProductWishlistButton";
import {
  getProductImage,
  getProductPrice,
  isProductPrice,
} from "@/lib/product";
import {
  ANALYTICS_CURRENCY,
  productToAnalyticsItem,
  trackEcommerceEvent,
} from "@/lib/analytics";

export function ProductInfo({
  product,
  selectedVariant,
  onVariantChange,
  customization,
  onCustomizationChange,
  ready,
  preparingImages,
  onPreparingChange,
}: {
  product: Product;
  selectedVariant?: ProductVariant;
  onVariantChange: (variant: ProductVariant) => void;
  customization: StoredProductCustomization;
  onCustomizationChange: Dispatch<SetStateAction<StoredProductCustomization>>;
  ready: boolean;
  preparingImages: boolean;
  onPreparingChange: (preparing: boolean) => void;
}) {
  const dispatch = useAppDispatch();
  const cart = useAppSelector(selectCartState);
  const [added, setAdded] = useState(false);

  const price = getProductPrice(product, selectedVariant);
  const productId = product.productId || product._id;

  const available =
    product.isAvailable &&
    Boolean(selectedVariant?.isActive) &&
    selectedVariant?.isAvailable !== false &&
    Boolean(selectedVariant?.sku) &&
    isProductPrice(price);
  const canBuy = ready && available;

  const ratingLabel = useMemo(
    () =>
      `${product.ratings.average.toFixed(1)} out of 5 from ${product.reviewCount} reviews`,
    [product.ratings.average, product.reviewCount],
  );

  const add = () => {
    if (preparingImages || !ready) return;
    if (
      product.customization.spotifyLink &&
      customization.spotifyLink.trim() &&
      !isSpotifyLink(customization.spotifyLink)
    ) {
      toast.error("Enter a valid Spotify song or playlist URL.");
      return;
    }
    if (!selectedVariant) {
      if (process.env.NODE_ENV === "development")
        console.debug(
          "[cart] Add to Bag stopped: product has variants but no variant is selected.",
          { productId },
        );
      toast.error("Please choose an option before adding to your bag.");
      return;
    }

    if (!canBuy) {
      if (process.env.NODE_ENV === "development")
        console.debug(
          "[cart] Add to Bag stopped: product or selected variant is unavailable.",
          { productId, isAvailable: product.isAvailable, selectedVariant },
        );
      toast.error("This product cannot be added right now.");
      return;
    }

    // Preserve the existing SKU-only cart shape without requiring a catalog variant ID.
    const cartItem: CartItem = {
      productId: product._id || productId,
      variantSku: selectedVariant.sku,
      quantity: 1,
      product: {
        name: product.name,
        slug: product.slug,
        price,
        image: getProductImage(product, selectedVariant),
      },
      customization: {
        ...(product.customization.text && customization.text.trim()
          ? { text: customization.text }
          : {}),
        ...(product.customization.images && customization.images.length
          ? { images: [...customization.images] }
          : {}),
        ...(product.customization.spotifyLink &&
        customization.spotifyLink.trim()
          ? { spotifyLink: customization.spotifyLink.trim() }
          : {}),
      },
    };

    try {
      writeCartStorage(cartReducer(cart, addItem(cartItem)).items);
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Your bag could not be saved.",
      );
      return;
    }
    dispatch(addItem(cartItem));
    trackEcommerceEvent("add_to_cart", {
      currency: ANALYTICS_CURRENCY,
      value: price,
      items: [
        productToAnalyticsItem(product, {
          variant: selectedVariant,
          quantity: 1,
        }),
      ],
    });

    setAdded(true);

    toast.success(`${product.name} added to your bag`);

    // Product adds open the global cart drawer; the header bag link navigates to /cart.
    dispatch(setActiveModal("cart"));

    window.setTimeout(() => setAdded(false), 1800);
  };

  return (
    <section
      aria-labelledby="product-title"
      className="lg:sticky lg:top-28 lg:self-start"
    >
      <p className="text-muted-foreground text-xs font-medium tracking-[0.16em] uppercase">
        {product.category}
      </p>
      <h1
        id="product-title"
        className="font-display text-foreground mt-3 text-[clamp(2.25rem,4vw,3.75rem)] leading-[1.05]"
      >
        {product.name}
      </h1>
      {product.shortDescription ? (
        <p className="text-muted-foreground mt-5 max-w-xl text-base leading-7">
          {product.shortDescription}
        </p>
      ) : null}
      <div
        className="mt-5 flex items-center gap-2 text-sm"
        aria-label={ratingLabel}
      >
        <Star aria-hidden className="fill-warning text-warning size-4" />
        <span className="font-semibold">
          {product.ratings.average.toFixed(1)}
        </span>
        <span className="text-muted-foreground">
          ({product.reviewCount} reviews)
        </span>
      </div>
      <div className="border-border mt-7 border-y py-6">
        <Price price={price} />
        <div className="mt-3">
          <Availability available={available} />
        </div>
      </div>
      <div className="mt-7">
        <VariantSelector
          variants={product.variants}
          selectedVariant={selectedVariant}
          onSelect={onVariantChange}
        />
      </div>
      {selectedVariant?.sku ? (
        <p className="text-muted-foreground mt-3 text-xs">
          SKU: {selectedVariant.sku}
        </p>
      ) : null}
      <CustomizationInputs
        enabled={product.customization}
        value={customization}
        onChange={onCustomizationChange}
        onPreparingChange={onPreparingChange}
        onReset={() => {
          onCustomizationChange({
            ...emptyProductCustomization,
            selectedVariantSku: selectedVariant?.sku ?? "",
          });
          clearProductCustomization(product._id);
          if (product.productId !== product._id)
            clearProductCustomization(product.productId);
        }}
      />
      <div className="mt-8 flex gap-3">
        <button
          type="button"
          onClick={add}
          disabled={!canBuy || preparingImages}
          className="button-base bg-foreground text-background hover:bg-foreground/90 hidden h-14 flex-1 rounded-full text-sm disabled:opacity-40 sm:inline-flex"
        >
          {added
            ? "Added to bag"
            : product.isAvailable
              ? "Add to bag"
              : "Unavailable"}
        </button>
        <ProductWishlistButton
          productId={product._id}
          name={product.name}
          analyticsItem={productToAnalyticsItem(product, {
            variant: selectedVariant,
          })}
          className="center border-border size-14 rounded-full border"
        />
        <ShareButton
          name={product.name}
          shortDescription={product.shortDescription}
        />
      </div>
      {product.tags.length ? (
        <ul aria-label="Product tags" className="mt-8 flex flex-wrap gap-2">
          {product.tags.map((tag) => (
            <li
              key={tag}
              className="bg-muted text-muted-foreground rounded-full px-3 py-1 text-xs"
            >
              {tag}
            </li>
          ))}
        </ul>
      ) : null}
      <StickyMobileCTA
        name={product.name}
        price={price}
        available={canBuy && !preparingImages}
        added={added}
        onAdd={add}
      />
    </section>
  );
}
