export interface ProductImage {
  url: string;
  altText?: string;
  position: number;
}

export interface ProductVariant {
  id: string;
  sku: string;
  name: string;
  attributes: Record<string, string>;
  price?: number;
  compareAtPrice?: number;
  imageUrl?: string;
  isActive: boolean;
}

export interface ProductAttribute {
  name: string;
  values: string[];
}

export interface ProductSpecification {
  name: string;
  value: string;
  group?: string;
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

export interface FrontendProduct {
  id: string;
  name: string;
  slug: string;
  shortDescription?: string;
  longDescription?: string;
  category: string;
  images: ProductImage[];
  variants: ProductVariant[];
  attributes: ProductAttribute[];
  specifications: ProductSpecification[];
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

export interface BackendProduct extends Omit<
  FrontendProduct,
  "id" | "variants"
> {
  _id: unknown;
  variants: Array<Omit<ProductVariant, "id"> & { _id?: unknown }>;
}

export type Product = FrontendProduct;
