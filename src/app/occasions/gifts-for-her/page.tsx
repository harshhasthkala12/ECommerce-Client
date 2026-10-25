import {
  getOccasionMetadata,
  OccasionCatalogPage,
  type OccasionCatalogPageProps,
} from "@/components/occasion";
import type { Metadata } from "next";

export async function generateMetadata({
  searchParams,
}: Pick<OccasionCatalogPageProps, "searchParams">): Promise<Metadata> {
  return getOccasionMetadata("her", await searchParams);
}

export default function GiftsForHerPage({
  searchParams,
}: Pick<OccasionCatalogPageProps, "searchParams">) {
  return <OccasionCatalogPage occasion="her" searchParams={searchParams} />;
}
