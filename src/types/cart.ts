export interface CartProductSnapshot {
  name: string;
  slug: string;
  image?: string;
  price: number;
  compareAtPrice?: number;
}

export interface CartVariantSnapshot {
  id: string;
  sku: string;
  name: string;
  attributes: Record<string, string>;
  price?: number;
  compareAtPrice?: number;
  imageUrl?: string;
}

export interface CartItem {
  productId: string;
  variantSku?: string;
  quantity: number;
  product: CartProductSnapshot;
  selectedVariant?: CartVariantSnapshot;
}

/** @deprecated Use CartItem. */
export type CartLine = CartItem;
