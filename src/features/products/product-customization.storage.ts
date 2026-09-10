import type { CartCustomization } from "@/types/cart";

export interface StoredProductCustomization {
  selectedVariantSku: string;
  text: string;
  spotifyLink: string;
  images: string[];
}

export const emptyProductCustomization: StoredProductCustomization = {
  selectedVariantSku: "",
  text: "",
  spotifyLink: "",
  images: [],
};

/** Migrate both the original product draft and v1 cart customization. */
export function normalizeCustomization(value: unknown): CartCustomization {
  if (!value || typeof value !== "object") return {};
  const custom = value as Record<string, unknown>;
  const text = typeof custom.text === "string" ? custom.text : custom.message;
  const legacyImage = custom.image ?? custom.uploadedImage;
  const images = Array.isArray(custom.images)
    ? custom.images.filter(
        (image): image is string =>
          typeof image === "string" && image.length > 0,
      )
    : typeof legacyImage === "string" && legacyImage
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
  /^https:\/\/(open\.)?spotify\.com\/(track|playlist)\/[A-Za-z0-9]+(?:[/?].*)?$/i.test(
    value.trim(),
  );

export const productCustomizationKey = (productId: string) =>
  `product-customization-${productId}`;

export const CUSTOMIZATION_CLEARED_EVENT = "hhk:customization-cleared";

export function readProductCustomization(
  productId: string,
): StoredProductCustomization {
  try {
    const value = JSON.parse(
      localStorage.getItem(productCustomizationKey(productId)) ?? "null",
    ) as Partial<StoredProductCustomization> | null;
    if (!value) return { ...emptyProductCustomization };
    const custom = normalizeCustomization(value);
    return {
      selectedVariantSku:
        typeof value.selectedVariantSku === "string"
          ? value.selectedVariantSku
          : "",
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
      JSON.stringify(value),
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
