import type { CartItem, OrderItemRequest } from "@/types";
import { getCartItemKey } from "@/features/cart/store/cart-slice";
import {
  isSpotifyLink,
  normalizeCustomization,
} from "@/features/products/product-customization.storage";

export class CustomizationUploadError extends Error { }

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
  const normalized = items.map((item) => ({
    ...item,
    customization: normalizeCustomization(item.customization),
  }));
  for (const item of normalized) {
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
    const custom = item.customization;
    const key = getCartItemKey(item);
    // allSettled waits for successful siblings to be saved even when one upload fails.
    const uploads = await Promise.allSettled(
      (custom.images ?? []).map(async (source, index) => {
        if (isUploadedImage(source)) return source;
        try {
          const extension =
            (
              source.match(/^data:image\/(jpeg|jpg|png|webp|gif);/i)?.[1] ??
              "png"
            ).replace("jpeg", "jpg");
          const url = await uploader!.uploadCustomizationImage(
            source,
            `custom_images/${tempOrderId}/${encodeURIComponent(key)}-${index}.${extension}`);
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
      productId: item.productId,
      ...(item.variantId
        ? { variantId: item.variantId }
        : item.variantSku
          ? { variantSku: item.variantSku }
          : {}),
      quantity: item.quantity,
      ...(Object.keys(customization).length ? { customization } : {}),
    });
  }
  return prepared;
}
