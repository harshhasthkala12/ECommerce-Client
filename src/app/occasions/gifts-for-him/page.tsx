import {
  getOccasionMetadata,
  OccasionCatalogPage,
  type OccasionCatalogPageProps,
} from "@/components/occasion";
import type { Metadata } from "next";

export async function generateMetadata({
  searchParams,
}: Pick<OccasionCatalogPageProps, "searchParams">): Promise<Metadata> {
  return getOccasionMetadata("him", await searchParams);
}

export default function GiftsForHimPage({
  searchParams,
}: Pick<OccasionCatalogPageProps, "searchParams">) {
  return <OccasionCatalogPage occasion="him" searchParams={searchParams} />;
}
