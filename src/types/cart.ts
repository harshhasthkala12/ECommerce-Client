export interface CartProductSnapshot {
  name: string;
  slug: string;
  image?: string;
  price: number;
}

export interface CartVariantSnapshot {
  sku: string;
  name: string;
  attributes: Record<string, string>;
  price: number;
  imageUrl?: string;
}

export interface CartItem {
  /** Stable line identity; must not change when an image is uploaded. */
  id?: string;
  productId: string;
  /** Permanent catalog variant identity, submitted to the Order API. */
  variantSku?: string;
  quantity: number;
  product: CartProductSnapshot;
  selectedVariant?: CartVariantSnapshot;
  customization?: CartCustomization;
}

export interface CartCustomization {
  text?: string;
  /** Local data URLs until checkout; Firebase download URLs after upload. */
  images?: string[];
  spotifyLink?: string;
}
