import type { Metadata } from "next";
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
import { getProduct } from "./product-data";
import { sortProductImages } from "@/types/product";

type ProductPageProps = { params: Promise<{ slug: string }> };

async function loadProduct(slug: string) {
  try {
    const product = await getProduct(slug);
    return product;
  } catch (error) {
    if (error instanceof ApiError && error.code === "PRODUCT_NOT_FOUND")
      notFound();
    throw error;
  }
}

export async function generateMetadata({
  params,
}: ProductPageProps): Promise<Metadata> {
  const { slug } = await params;
  try {
    const product = await loadProduct(slug);
    const primaryImage = sortProductImages(product.images)[0];
    return {
      title: product.seo.title || product.name,
      description: product.seo.description || product.shortDescription,
      keywords: product.seo.keywords?.length
        ? product.seo.keywords
        : product.tags,
      alternates: product.seo.canonicalUrl
        ? { canonical: product.seo.canonicalUrl }
        : undefined,
      openGraph: {
        title: product.seo.title || product.name,
        description: product.seo.description || product.shortDescription,
        images: primaryImage?.url ? [primaryImage.url] : [],
      },
    };
  } catch {
    return { title: "Product" };
  }
}

export default async function ProductPage({ params }: ProductPageProps) {
  const { slug } = await params;
  const product = await loadProduct(slug);

  if (!product?._id) {
    notFound();
  }

  return (
    <article className="pb-24 sm:pb-0">
      <div className="container-wrapper py-6 sm:py-10 lg:py-14">
        <ProductHero key={product.productId} product={product} />
        <div className="mt-14 sm:mt-20">
          <TrustBadges />
        </div>
        <div className="mt-8">
          <DeliveryInfo />
        </div>
        <Description description={product.longDescription} />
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
