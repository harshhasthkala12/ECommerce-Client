import type { CartItem, CartVariantSnapshot, OrderItemRequest } from "@/types";
import { getCartItemKey } from "@/features/cart/store/cart-slice";
import { isSpotifyLink } from "@/features/products/product-customization.storage";
import { productService } from "@/services/product";
import { getCartItemPrice } from "@/features/cart/store/cart-item";
import { isProductPrice } from "@/lib/product";

export class CustomizationUploadError extends Error {}

function isUploadedImage(source: string): boolean {
  try {
    const url = new URL(source);
    return (
      url.protocol === "https:" &&
      Boolean(url.hostname) &&
      !url.username &&
      !url.password &&
      source === source.trim()
    );
  } catch {
    return false;
  }
}

/** Validate the entire bag before uploading; persist successes independently for safe retries. */
export async function prepareOrderItems(
  items: CartItem[],
  tempOrderId: string,
  onUploaded: (key: string, source: string, url: string) => void,
  onProgress: (completed: number, total: number) => void,
  onResolved?: (key: string, id: string, variant: CartVariantSnapshot) => void,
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
    id: getCartItemKey(item),
    customization: item.customization ?? {},
  }));
  const resolutions: Array<{
    key: string;
    id: string;
    variant: CartVariantSnapshot;
  }> = [];
  for (const item of normalized) {
    const product = catalog.get(item.product.slug);
    if (
      !product ||
      ![product.productId, product._id].some(
        (id) => id?.toLowerCase() === item.productId.toLowerCase(),
      ) ||
      !/^[a-f\d]{24}$/i.test(product._id) ||
      !product.isAvailable
    )
      throw new CustomizationUploadError(
        "Please remove and re-add " +
          item.product.name +
          "; this product is no longer available.",
      );
    if (
      !Number.isInteger(item.quantity) ||
      item.quantity < 1 ||
      item.quantity > 100
    )
      throw new CustomizationUploadError(
        "Please choose a quantity between 1 and 100 for " +
          item.product.name +
          ".",
      );
    const sku = item.selectedVariant?.sku ?? item.variantSku;
    const matches = product.variants.filter(
      (variant) => variant.sku === sku && variant.isActive,
    );
    const variant = matches.length === 1 ? matches[0] : undefined;
    if (!variant || !variant.isActive || variant.isAvailable === false)
      throw new CustomizationUploadError(
        "Please re-add " + item.product.name + " with an available option.",
      );
    if (
      !isProductPrice(variant.price) ||
      getCartItemPrice(item) !== variant.price
    )
      throw new CustomizationUploadError(
        "The price of " +
          item.product.name +
          " has changed. Please remove and re-add it before checking out.",
      );
    const custom = item.customization;
    if (
      (Boolean(custom.text?.trim()) && !product.customization.text) ||
      (Boolean(custom.images?.length) && !product.customization.images) ||
      (Boolean(custom.spotifyLink?.trim()) &&
        !product.customization.spotifyLink)
    )
      throw new CustomizationUploadError(
        "The customization options for " +
          item.product.name +
          " have changed. Please remove and re-add it.",
      );
    if ((custom.images?.length ?? 0) > 1)
      throw new CustomizationUploadError(
        "Please re-add " +
          item.product.name +
          " with one customization image. Your existing images have been preserved.",
      );
    if (custom.spotifyLink && !isSpotifyLink(custom.spotifyLink))
      throw new CustomizationUploadError(
        "Please re-add " +
          item.product.name +
          " with a valid Spotify song or playlist URL.",
      );
    item.variantSku = variant.sku;
    resolutions.push({
      key: item.id,
      id: item.id,
      variant: {
        sku: variant.sku,
        name: variant.name,
        attributes: { ...variant.attributes },
        price: variant.price,
        ...(variant.imageUrl ? { imageUrl: variant.imageUrl } : {}),
      },
    });
  }
  for (const resolution of resolutions)
    onResolved?.(resolution.key, resolution.id, resolution.variant);
  const total = normalized.filter((item) => {
    const source = item.customization.images?.[0];
    return source && !isUploadedImage(source);
  }).length;
  let completed = 0;
  onProgress(0, total);
  const uploader = total ? await import("@/lib/firebase/storage") : null;
  const prepared = await Promise.allSettled(
    normalized.map(async (item): Promise<OrderItemRequest> => {
      const custom = item.customization;
      const source = custom.images?.[0];
      let image = source;
      if (source && !isUploadedImage(source)) {
        try {
          const extension = (
            source.match(/^data:image\/(jpeg|jpg|png|webp|gif);/i)?.[1] ?? "png"
          ).replace("jpeg", "jpg");
          if (!uploader) throw new Error("Image uploads are unavailable.");
          image = await uploader.uploadCustomizationImage(
            source,
            "custom_images/" +
              tempOrderId +
              "/" +
              encodeURIComponent(item.id) +
              "." +
              extension,
          );
          if (!isUploadedImage(image))
            throw new Error("The uploaded image URL is invalid.");
          onUploaded(item.id, source, image);
          onProgress(++completed, total);
        } catch (error) {
          throw new CustomizationUploadError(
            "Couldn't upload an image for " +
              item.product.name +
              ". Your bag is safe. " +
              (error instanceof Error && !("code" in error)
                ? error.message
                : "Please check your connection and try again."),
          );
        }
      }
      const customization = {
        ...(custom.text?.trim() ? { text: custom.text } : {}),
        ...(image ? { image } : {}),
        ...(custom.spotifyLink?.trim()
          ? { spotifyLink: custom.spotifyLink }
          : {}),
      };
      return {
        variantSku: item.variantSku!,
        quantity: item.quantity,
        ...(Object.keys(customization).length ? { customization } : {}),
      };
    }),
  );
  const failed = prepared.find((item) => item.status === "rejected");
  if (failed?.status === "rejected") throw failed.reason;
  return prepared.flatMap((item) =>
    item.status === "fulfilled" ? [item.value] : [],
  );
}
