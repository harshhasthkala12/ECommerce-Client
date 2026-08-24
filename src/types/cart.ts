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
  productId: string;
  variantSku?: string;
  quantity: number;
  product: CartProductSnapshot;
  selectedVariant?: CartVariantSnapshot;
  customization: { message: string; spotifyLink: string; image: string | null };
}

/** @deprecated Use CartItem. */
export type CartLine = CartItem;
