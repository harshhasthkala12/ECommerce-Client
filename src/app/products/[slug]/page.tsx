import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { ApiError } from "@/services/api/errors";
import {
  Description,
  DeliveryInfo,
  Personalization,
  ProductHero,
  RelatedProducts,
  RelatedProductsSkeleton,
  Specifications,
  TrustBadges,
} from "@/components/product";
import { getProduct } from "./product-data";

type ProductPageProps = { params: Promise<{ slug: string }> };

async function loadProduct(slug: string) {
  try {
    const product = await getProduct(slug);
    return product;
  } catch (error) {
    if (error instanceof ApiError && error.status === 404) notFound();
    throw error;
  }
}

export async function generateMetadata({
  params,
}: ProductPageProps): Promise<Metadata> {
  const { slug } = await params;
  try {
    const product = await loadProduct(slug);
    return {
      title: product.seo.title || product.name,
      description: product.seo.description || product.shortDescription,
      keywords: product.seo.keywords,
      alternates: product.seo.canonicalUrl
        ? { canonical: product.seo.canonicalUrl }
        : undefined,
      openGraph: {
        title: product.seo.title || product.name,
        description: product.seo.description || product.shortDescription,
        images: product.images[0]?.url ? [product.images[0].url] : [],
      },
    };
  } catch {
    return { title: "Product" };
  }
}

export default async function ProductPage({ params }: ProductPageProps) {
  const { slug } = await params;
  const product = await loadProduct(slug);
  if (!product?.id) notFound();

  return (
    <article className="pb-24 sm:pb-0">
      <div className="container-wrapper py-6 sm:py-10 lg:py-14">
        <ProductHero product={product} />
        <div className="mt-14 sm:mt-20">
          <TrustBadges />
        </div>
        <div className="mt-8">
          <DeliveryInfo />
        </div>
        <Description description={product.longDescription} />
        <Specifications
          specifications={product.specifications}
          attributes={product.attributes}
        />
        <Personalization />
        <Suspense fallback={<RelatedProductsSkeleton />}>
          <RelatedProducts productId={product.id} />
        </Suspense>
      </div>
    </article>
  );
}
