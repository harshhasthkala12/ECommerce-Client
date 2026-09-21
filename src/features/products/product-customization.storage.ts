import type { CartCustomization } from "@/types/cart";

export interface StoredProductCustomization {
  selectedVariantId: string;
  /** Read-only migration fallback for pre-ID product drafts. */
  selectedVariantSku?: string;
  text: string;
  spotifyLink: string;
  images: string[];
}

export const emptyProductCustomization: StoredProductCustomization = {
  selectedVariantId: "",
  text: "",
  spotifyLink: "",
  images: [],
};

const isRecord = (value: unknown): value is Record<string, unknown> =>
  value !== null && typeof value === "object" && !Array.isArray(value);

function isSavedImage(value: unknown): value is string {
  if (typeof value !== "string") return false;
  if (
    /^data:image\/(jpeg|png|webp|gif);base64,[A-Za-z0-9+/]+={0,2}$/i.test(value)
  )
    return true;
  try {
    return ["http:", "https:"].includes(new URL(value).protocol);
  } catch {
    return false;
  }
}

/** Storage migration only; runtime components and order payloads use canonical fields. */
export function normalizeCustomization(value: unknown): CartCustomization {
  if (!isRecord(value)) return {};
  const custom = value;
  const text = typeof custom.text === "string" ? custom.text : custom.message;
  const legacyImage = custom.image ?? custom.uploadedImage;
  const images = Array.isArray(custom.images)
    ? [...new Set(custom.images.filter(isSavedImage))]
    : isSavedImage(legacyImage)
      ? [legacyImage]
      : [];
  return {
    ...(typeof text === "string" && text.trim() ? { text } : {}),
    ...(images.length ? { images } : {}),
    ...(typeof custom.spotifyLink === "string" && custom.spotifyLink.trim()
      ? { spotifyLink: custom.spotifyLink }
      : {}),
  };
}

export const isSpotifyLink = (value: string) =>
  /^https:\/\/open\.spotify\.com\/(?:track|playlist)\/[A-Za-z0-9]+(?:[?#][^\s]*)?$/.test(
    value,
  );

export const productCustomizationKey = (productId: string) =>
  `product-customization-${productId}`;

export const CUSTOMIZATION_CLEARED_EVENT = "hhk:customization-cleared";

export function readProductCustomization(
  productId: string,
  legacyProductId?: string,
): StoredProductCustomization {
  try {
    const value: unknown = JSON.parse(
      localStorage.getItem(productCustomizationKey(productId)) ??
        (legacyProductId
          ? localStorage.getItem(productCustomizationKey(legacyProductId))
          : null) ??
        "null",
    );
    if (!isRecord(value)) return { ...emptyProductCustomization, images: [] };
    const custom = normalizeCustomization(value);
    return {
      selectedVariantId:
        typeof value.selectedVariantId === "string"
          ? value.selectedVariantId
          : "",
      ...(typeof value.selectedVariantSku === "string"
        ? { selectedVariantSku: value.selectedVariantSku }
        : {}),
      text: custom.text ?? "",
      spotifyLink: custom.spotifyLink ?? "",
      images: custom.images ?? [],
    };
  } catch (error) {
    if (process.env.NODE_ENV === "development")
      console.debug(
        "[product-customization] Failed to restore local customization.",
        { productId, error },
      );
    return { ...emptyProductCustomization };
  }
}

export function writeProductCustomization(
  productId: string,
  value: StoredProductCustomization,
) {
  try {
    localStorage.setItem(
      productCustomizationKey(productId),
      JSON.stringify({
        selectedVariantId: value.selectedVariantId,
        text: value.text,
        spotifyLink: value.spotifyLink,
        images: value.images,
      }),
    );
  } catch {
    throw new Error(
      "Your browser could not save these images. Choose smaller images or free some browser storage, then try again.",
    );
  }
}

export function clearProductCustomization(productId: string) {
  try {
    localStorage.removeItem(productCustomizationKey(productId));
  } catch (error) {
    if (process.env.NODE_ENV === "development")
      console.debug(
        "[product-customization] Failed to clear local customization.",
        { productId, error },
      );
  }
  // Same-tab storage writes do not emit a storage event. Reset any mounted PDP too.
  window.dispatchEvent(
    new CustomEvent(CUSTOMIZATION_CLEARED_EVENT, { detail: productId }),
  );
}

export function clearOrphanedProductCustomizations(
  remainingProductIds: readonly string[],
) {
  const remaining = new Set(remainingProductIds);
  const keys: string[] = [];
  try {
    for (let index = 0; index < localStorage.length; index++) {
      const key = localStorage.key(index);
      if (
        key?.startsWith("product-customization-") &&
        !remaining.has(key.slice("product-customization-".length))
      )
        keys.push(key);
    }
  } catch {
    return;
  }
  keys.forEach((key) =>
    clearProductCustomization(key.slice("product-customization-".length)),
  );
}
