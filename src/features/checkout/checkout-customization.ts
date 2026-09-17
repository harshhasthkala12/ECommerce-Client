import type { CartItem, OrderItemRequest } from "@/types";
import { getCartItemKey } from "@/features/cart/store/cart-slice";
import { isSpotifyLink } from "@/features/products/product-customization.storage";
import { productService } from "@/services/product";
import { getCartItemPrice } from "@/features/cart/store/cart-item";

export class CustomizationUploadError extends Error {}

function isUploadedImage(source: string): boolean {
  try {
    const url = new URL(source);
    return (
      url.protocol === "https:" &&
      (url.hostname === "firebasestorage.googleapis.com" ||
        url.hostname === "storage.googleapis.com")
    );
  } catch {
    return false;
  }
}

/** Runs only after form validation. Persist each completed upload before any order request. */
export async function prepareOrderItems(
  items: CartItem[],
  tempOrderId: string,
  onUploaded: (key: string, source: string, url: string) => void,
  onProgress: (completed: number, total: number) => void,
): Promise<OrderItemRequest[]> {
  if (!items.length || items.length > 100)
    throw new CustomizationUploadError(
      "Your bag must contain between 1 and 100 items.",
    );
  const catalog = new Map(
    await Promise.all(
      [...new Set(items.map((item) => item.product.slug))].map(async (slug) => {
        const response = await productService.getProductBySlug(slug);
        return [slug, response.data.data] as const;
      }),
    ),
  );
  const normalized = items.map((item) => ({
    ...item,
    customization: item.customization ?? {},
  }));
  for (const item of normalized) {
    const product = catalog.get(item.product.slug);
    if (
      !product ||
      (item.productId !== product.productId &&
        item.productId !== product._id) ||
      !/^[a-f\d]{24}$/i.test(product._id) ||
      !product.isAvailable
    )
      throw new CustomizationUploadError(
        `Please remove and re-add ${item.product.name}; this product is no longer available.`,
      );
    if (
      !Number.isInteger(item.quantity) ||
      item.quantity < 1 ||
      item.quantity > 100
    )
      throw new CustomizationUploadError(
        `Please choose a quantity between 1 and 100 for ${item.product.name}.`,
      );
    const sku = item.selectedVariant?.sku ?? item.variantSku;
    if (sku || product.variants.length) {
      const variant = product.variants.find(
        (candidate) => candidate.sku === sku && candidate.isActive,
      );
      if (!variant)
        throw new CustomizationUploadError(
          `Please re-add ${item.product.name} with an available option.`,
        );
      // The deployed Orders contract selects by variantId; public variants have no IDs.
      // Sending SKU or omitting the option would reject it or order the base product.
      throw new CustomizationUploadError(
        `Checkout cannot safely submit the selected option for ${item.product.name} yet. Your bag is safe; please contact support.`,
      );
    }
    if (getCartItemPrice(item) !== product.pricing)
      throw new CustomizationUploadError(
        `The price of ${item.product.name} has changed. Please remove and re-add it before checking out.`,
      );
    if (
      (item.customization.text !== undefined && !product.customization.text) ||
      (item.customization.images !== undefined &&
        !product.customization.images) ||
      (item.customization.spotifyLink !== undefined &&
        !product.customization.spotifyLink)
    )
      throw new CustomizationUploadError(
        `The customization options for ${item.product.name} have changed. Please remove and re-add it.`,
      );
    if (
      item.customization.spotifyLink &&
      !isSpotifyLink(item.customization.spotifyLink)
    ) {
      throw new CustomizationUploadError(
        `Please re-add ${item.product.name} with a valid Spotify song or playlist URL.`,
      );
    }
  }
  const total = normalized.reduce(
    (sum, item) =>
      sum +
      (item.customization.images?.filter((source) => !isUploadedImage(source))
        .length ?? 0),
    0,
  );
  let completed = 0;
  onProgress(0, total);
  const uploader = total ? await import("@/lib/firebase/storage") : null;
  const prepared: OrderItemRequest[] = [];
  for (const item of normalized) {
    const product = catalog.get(item.product.slug);
    if (!product)
      throw new CustomizationUploadError(
        "A product could not be verified. Please try again.",
      );
    const custom = item.customization;
    const key = getCartItemKey(item);
    // allSettled waits for successful siblings to be saved even when one upload fails.
    const uploads = await Promise.allSettled(
      (custom.images ?? []).map(async (source, index) => {
        if (isUploadedImage(source)) return source;
        try {
          const extension = (
            source.match(/^data:image\/(jpeg|jpg|png|webp|gif);/i)?.[1] ?? "png"
          ).replace("jpeg", "jpg");
          if (!uploader) throw new Error("Image uploads are unavailable.");
          const url = await uploader.uploadCustomizationImage(
            source,
            `custom_images/${tempOrderId}/${encodeURIComponent(key)}-${index}.${extension}`,
          );
          onUploaded(key, source, url);
          onProgress(++completed, total);
          return url;
        } catch (error) {
          throw new CustomizationUploadError(
            `Couldn't upload an image for ${item.product.name}. Your bag is safe. ${error instanceof Error && !("code" in error) ? error.message : "Please check your connection and try again."}`,
          );
        }
      }),
    );
    const failed = uploads.find((upload) => upload.status === "rejected");
    if (failed?.status === "rejected") throw failed.reason;
    const images = uploads.flatMap((upload) =>
      upload.status === "fulfilled" ? [upload.value] : [],
    );
    const customization = {
      ...(custom.text?.trim() ? { text: custom.text.trim() } : {}),
      ...(images.length ? { images } : {}),
      ...(custom.spotifyLink?.trim()
        ? { spotifyLink: custom.spotifyLink.trim() }
        : {}),
    };
    prepared.push({
      productId: product._id,
      quantity: item.quantity,
      ...(Object.keys(customization).length ? { customization } : {}),
    });
  }
  return prepared;
}
