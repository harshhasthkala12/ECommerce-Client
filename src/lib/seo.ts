import type { Metadata } from "next";
import type { Product, ProductVariant } from "@/types";
import { isProductPrice } from "@/lib/product";
import { absoluteSiteUrl } from "@/lib/site-url";
import { sortProductImages } from "@/types/product";

const BRAND_NAME = "Harsh Hasthkala";
const SCHEMA_ORIGIN = "https://schema.org";

export type JsonLdValue = Record<string, unknown> | readonly unknown[];
export type CatalogSearchParams = Record<string, string | string[] | undefined>;

export interface BreadcrumbItem {
  name: string;
  path: string;
}

function cleanText(value: unknown): string {
  if (typeof value !== "string") return "";
  return value
    .replace(/<[^>]*>/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function truncate(value: string, maxLength: number): string {
  if (value.length <= maxLength) return value;
  const shortened = value.slice(0, maxLength + 1).replace(/\s+\S*$/, "");
  return `${shortened || value.slice(0, maxLength - 1)}…`;
}

export function absolutePublicUrl(value: unknown): string | undefined {
  const text = cleanText(value);
  if (!text) return undefined;

  try {
    const url = new URL(text, absoluteSiteUrl("/"));
    if (url.protocol !== "http:" && url.protocol !== "https:") return undefined;
    url.hash = "";
    return url.toString();
  } catch {
    return undefined;
  }
}

export function productPath(slug: string): string {
  return `/products/${encodeURIComponent(slug.trim())}`;
}

export function canonicalProductUrl(product: Pick<Product, "slug">): string {
  return absoluteSiteUrl(productPath(product.slug));
}

export function productDescription(product: Product): string {
  const supplied = cleanText(
    product.seo?.description ||
      product.shortDescription ||
      product.longDescription,
  );
  if (supplied) return truncate(supplied, 160);

  return truncate(
    `Discover ${cleanText(product.name)} at ${BRAND_NAME}. Explore personalized gifting options and product details.`,
    160,
  );
}

function validTitle(value: unknown, fallback: string): string {
  return truncate(cleanText(value) || fallback, 65);
}

function metadataTitle(title: string): Metadata["title"] {
  return title.toLocaleLowerCase().includes(BRAND_NAME.toLocaleLowerCase())
    ? { absolute: title }
    : title;
}

export function buildProductMetadata(product: Product): Metadata {
  const fallbackTitle = cleanText(product.name) || "Personalized Gift";
  const title = validTitle(product.seo?.title, fallbackTitle);
  const description = productDescription(product);
  const canonical = canonicalProductUrl(product);
  const images = sortProductImages(product.images ?? [])
    .map((image) => {
      const url = absolutePublicUrl(image.url);
      return url
        ? { url, alt: cleanText(image.altText) || fallbackTitle }
        : null;
    })
    .filter((image): image is { url: string; alt: string } => image !== null);

  return {
    title: metadataTitle(title),
    description,
    keywords: product.seo?.keywords?.length
      ? product.seo.keywords
      : product.tags,
    alternates: { canonical },
    robots: { index: true, follow: true },
    openGraph: {
      type: "website",
      title,
      description,
      url: canonical,
      siteName: BRAND_NAME,
      images,
    },
    twitter: {
      card: images.length ? "summary_large_image" : "summary",
      title,
      description,
      images: images.length ? images.map(({ url }) => url) : undefined,
    },
  };
}

function uniqueActiveVariants(variants: readonly ProductVariant[]) {
  const counts = new Map<string, number>();
  for (const variant of variants) {
    const sku = cleanText(variant.sku);
    if (variant.isActive && sku && isProductPrice(variant.price)) {
      counts.set(sku, (counts.get(sku) ?? 0) + 1);
    }
  }

  return variants.filter((variant) => {
    const sku = cleanText(variant.sku);
    return (
      variant.isActive &&
      Boolean(sku) &&
      counts.get(sku) === 1 &&
      isProductPrice(variant.price)
    );
  });
}

function offer(
  product: Product,
  canonical: string,
  price: number,
  variant?: ProductVariant,
) {
  return {
    "@type": "Offer",
    url: canonical,
    price: price.toFixed(2),
    priceCurrency: "INR",
    availability: `${SCHEMA_ORIGIN}/${
      product.isAvailable &&
      variant !== undefined &&
      variant.isAvailable !== false
        ? "InStock"
        : "OutOfStock"
    }`,
    itemCondition: `${SCHEMA_ORIGIN}/NewCondition`,
    seller: { "@type": "Organization", name: BRAND_NAME },
    ...(variant
      ? {
          sku: cleanText(variant.sku),
          name:
            cleanText(variant.name) ||
            `${cleanText(product.name)} ${cleanText(variant.sku)}`,
        }
      : {}),
  };
}

function verifiedAggregateRating(product: Product) {
  const average = product.ratings?.average;
  const reviewCount = product.reviewCount;
  const distribution = product.ratings?.distribution;
  if (
    !Number.isFinite(average) ||
    average < 1 ||
    average > 5 ||
    !Number.isInteger(reviewCount) ||
    reviewCount <= 0 ||
    !distribution ||
    typeof distribution !== "object"
  ) {
    return undefined;
  }

  const counts = Object.values(distribution);
  if (
    !counts.length ||
    counts.some((count) => !Number.isInteger(count) || count < 0) ||
    counts.reduce((sum, count) => sum + count, 0) !== reviewCount
  ) {
    return undefined;
  }

  return {
    "@type": "AggregateRating",
    ratingValue: Number(average.toFixed(2)),
    bestRating: 5,
    worstRating: 1,
    reviewCount,
  };
}

export function buildProductJsonLd(product: Product): JsonLdValue | null {
  const name = cleanText(product.name);
  const identifier = cleanText(product.productId || product._id);
  const slug = cleanText(product.slug);
  if (!name || !identifier || !slug) return null;

  const canonical = canonicalProductUrl(product);
  const images = sortProductImages(product.images ?? [])
    .map((image) => absolutePublicUrl(image.url))
    .filter((url): url is string => Boolean(url));
  const variants = uniqueActiveVariants(product.variants ?? []);
  const offers = product.variants?.length
    ? variants.map((variant) =>
        offer(product, canonical, variant.price, variant),
      )
    : isProductPrice(product.pricing)
      ? [offer(product, canonical, product.pricing)]
      : [];

  // A Product without a truthful purchasable/out-of-stock price is not useful
  // product rich-result markup. Rendering nothing is safer than guessing.
  if (!offers.length) return null;

  const rating = verifiedAggregateRating(product);
  return {
    "@context": "https://schema.org",
    "@type": "Product",
    "@id": `${canonical}#product`,
    name,
    description: productDescription(product),
    ...(images.length ? { image: images } : {}),
    sku: identifier,
    brand: { "@type": "Brand", name: BRAND_NAME },
    offers: offers.length === 1 ? offers[0] : offers,
    ...(rating ? { aggregateRating: rating } : {}),
  };
}

export function buildBreadcrumbJsonLd(
  items: readonly BreadcrumbItem[],
): JsonLdValue | null {
  const normalized = items
    .map(({ name, path }) => ({
      name: cleanText(name),
      item: absolutePublicUrl(path),
    }))
    .filter((item): item is { name: string; item: string } =>
      Boolean(item.name && item.item),
    );
  if (normalized.length < 2) return null;

  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: normalized.map((item, index) => ({
      "@type": "ListItem",
      position: index + 1,
      ...item,
    })),
  };
}

function first(value: string | string[] | undefined): string {
  return Array.isArray(value) ? (value[0] ?? "") : (value ?? "");
}

export function catalogIndexing(
  basePath: string,
  raw: CatalogSearchParams,
): Pick<Metadata, "alternates" | "robots"> {
  const { canonical, hasFilter } = catalogCanonicalUrl(basePath, raw);

  return {
    alternates: { canonical },
    robots: { index: !hasFilter, follow: true },
  };
}

export function catalogCanonicalUrl(
  basePath: string,
  raw: CatalogSearchParams,
): { canonical: string; hasFilter: boolean } {
  const pageValue = Number(first(raw.page));
  const page = Number.isInteger(pageValue) && pageValue > 1 ? pageValue : 1;
  const hasFilter = Object.entries(raw).some(([key, value]) => {
    if (key === "page" || key.toLocaleLowerCase().startsWith("utm_")) {
      return false;
    }
    return Boolean(first(value).trim());
  });
  const canonical = hasFilter
    ? absoluteSiteUrl(basePath)
    : absoluteSiteUrl(page > 1 ? `${basePath}?page=${page}` : basePath);

  return { canonical, hasFilter };
}

export function serializeJsonLd(value: JsonLdValue): string {
  return JSON.stringify(value)
    .replace(/</g, "\\u003c")
    .replace(/\u2028/g, "\\u2028")
    .replace(/\u2029/g, "\\u2029");
}
