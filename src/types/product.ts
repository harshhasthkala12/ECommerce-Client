export interface ProductImage {
  url: string;
  altText?: string;
  position: number;
}

export interface ProductVariant {
  /** Optional legacy metadata; SKU is the permanent variant identity. */
  _id?: string;
  sku: string;
  name: string;
  attributes: Record<string, string>;
  price: number;
  imageUrl?: string;
  isActive: boolean;
  isAvailable?: boolean;
}

export interface ProductAttribute {
  name: string;
  values: string[];
}

export interface ProductCustomization {
  text: boolean;
  images: boolean;
  spotifyLink: boolean;
}

export interface ProductSeo {
  title?: string;
  description?: string;
  keywords: string[];
  canonicalUrl?: string;
}

export interface ProductRating {
  average: number;
  distribution: Record<string, number>;
}

export interface Product {
  _id: string;
  productId: string;
  name: string;
  slug: string;
  shortDescription?: string;
  longDescription?: string;
  category: string;
  images: ProductImage[];
  variants: ProductVariant[];
  attributes: ProductAttribute[];
  customization: ProductCustomization;
  pricing: number;
  seo: ProductSeo;
  tags: string[];
  ratings: ProductRating;
  reviewCount: number;
  isAvailable: boolean;
  isFeatured: boolean;
  createdAt: string;
  updatedAt: string;
}

export function sortProductImages(images: ProductImage[]): ProductImage[] {
  const seen = new Set<string>();
  return [...images]
    .sort((left, right) => left.position - right.position)
    .filter((image) => {
      if (!image.url || seen.has(image.url)) return false;
      seen.add(image.url);
      return true;
    });
}
