import {
  getOccasionMetadata,
  OccasionCatalogPage,
  type OccasionCatalogPageProps,
} from "@/components/occasion";

export const metadata = getOccasionMetadata("her");

export default function GiftsForHerPage({
  searchParams,
}: Pick<OccasionCatalogPageProps, "searchParams">) {
  return <OccasionCatalogPage occasion="her" searchParams={searchParams} />;
}
