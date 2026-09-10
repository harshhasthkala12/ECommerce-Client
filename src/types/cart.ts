export interface CartProductSnapshot {
  name: string;
  slug: string;
  image?: string;
  price: number;
}

export interface CartVariantSnapshot {
  sku: string;
  name?: string;
  attributes: Record<string, string>;
  price?: number;
  imageUrl?: string;
}

export interface CartItem {
  /** Stable identity for separately personalized copies of the same product. */
  id?: string;
  productId: string;
  variantId?: string;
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

/** @deprecated Use CartItem. */
export type CartLine = CartItem;
