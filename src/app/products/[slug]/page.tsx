import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { ApiError } from "@/services/api/errors";
import {
  Description,
  Customization,
  DeliveryInfo,
  ProductHero,
  RelatedProducts,
  RelatedProductsSkeleton,
  TrustBadges,
} from "@/components/product";
import { ProductReviews } from "@/components/product/Reviews/ProductReviews";
import { getProduct } from "./product-data";
import { JsonLd } from "@/components/seo";
import {
  buildBreadcrumbJsonLd,
  buildProductJsonLd,
  buildProductMetadata,
} from "@/lib/seo";

type ProductPageProps = { params: Promise<{ slug: string }> };

async function loadProduct(slug: string) {
  try {
    const product = await getProduct(slug);
    return product;
  } catch (error) {
    if (
      error instanceof ApiError &&
      (error.status === 404 || error.code === "PRODUCT_NOT_FOUND")
    )
      notFound();
    throw error;
  }
}

export async function generateMetadata({
  params,
}: ProductPageProps): Promise<Metadata> {
  const { slug } = await params;
  const product = await loadProduct(slug);
  if (!product?._id) notFound();
  return buildProductMetadata(product);
}

export default async function ProductPage({ params }: ProductPageProps) {
  const { slug } = await params;
  const product = await loadProduct(slug);

  if (!product?._id) {
    notFound();
  }

  const breadcrumbs = [
    { name: "Home", path: "/" },
    { name: "Products", path: "/products" },
    { name: product.name, path: `/products/${product.slug}` },
  ];

  return (
    <article className="pb-24 sm:pb-0">
      <JsonLd data={buildProductJsonLd(product)} />
      <JsonLd data={buildBreadcrumbJsonLd(breadcrumbs)} />
      <div className="container-wrapper py-6 sm:py-10 lg:py-14">
        <nav
          aria-label="Breadcrumb"
          className="text-muted-foreground pb-6 text-xs"
        >
          <ol className="flex min-w-0 flex-wrap items-center gap-2">
            <li>
              <Link
                href="/"
                className="hover:text-foreground inline-flex min-h-11 items-center"
              >
                Home
              </Link>
            </li>
            <li aria-hidden>/</li>
            <li>
              <Link
                href="/products"
                className="hover:text-foreground inline-flex min-h-11 items-center"
              >
                Products
              </Link>
            </li>
            <li aria-hidden>/</li>
            <li
              aria-current="page"
              className="text-foreground min-w-0 truncate"
            >
              {product.name}
            </li>
          </ol>
        </nav>
        <ProductHero key={product.productId} product={product} />
        <div className="mt-14 sm:mt-20">
          <TrustBadges />
        </div>
        <div className="mt-8">
          <DeliveryInfo />
        </div>
        <Description description={product.longDescription} />
        <ProductReviews productId={product._id} rating={product.rating} />
        <Customization
          customization={product.customization}
          attributes={product.attributes}
        />
        <Suspense fallback={<RelatedProductsSkeleton />}>
          <RelatedProducts productMongoId={product._id} />
        </Suspense>
      </div>
    </article>
  );
}
