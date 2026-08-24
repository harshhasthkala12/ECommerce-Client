export interface StoredProductCustomization {
  selectedVariantSku: string;
  message: string;
  spotifyLink: string;
  uploadedImage: string | null;
}

export const emptyProductCustomization: StoredProductCustomization = {
  selectedVariantSku: "",
  message: "",
  spotifyLink: "",
  uploadedImage: null,
};

export const productCustomizationKey = (productId: string) =>
  `product-customization-${productId}`;

export function readProductCustomization(productId: string): StoredProductCustomization {
  try {
    const value = JSON.parse(localStorage.getItem(productCustomizationKey(productId)) ?? "null") as Partial<StoredProductCustomization> | null;
    if (!value) return { ...emptyProductCustomization };
    return {
      selectedVariantSku: typeof value.selectedVariantSku === "string" ? value.selectedVariantSku : "",
      message: typeof value.message === "string" ? value.message : "",
      spotifyLink: typeof value.spotifyLink === "string" ? value.spotifyLink : "",
      uploadedImage: typeof value.uploadedImage === "string" ? value.uploadedImage : null,
    };
  } catch (error) {
    if (process.env.NODE_ENV === "development") console.debug("[product-customization] Failed to restore local customization.", { productId, error });
    return { ...emptyProductCustomization };
  }
}

export function writeProductCustomization(productId: string, value: StoredProductCustomization) {
  try { localStorage.setItem(productCustomizationKey(productId), JSON.stringify(value)); }
  catch (error) { if (process.env.NODE_ENV === "development") console.debug("[product-customization] Failed to persist local customization.", { productId, error }); }
}

export function clearProductCustomization(productId: string) {
  try { localStorage.removeItem(productCustomizationKey(productId)); }
  catch (error) { if (process.env.NODE_ENV === "development") console.debug("[product-customization] Failed to clear local customization.", { productId, error }); }
}
