import {
  getOccasionMetadata,
  OccasionCatalogPage,
  type OccasionCatalogPageProps,
} from "@/components/occasion";

export const metadata = getOccasionMetadata("him");

export default function GiftsForHimPage({
  searchParams,
}: Pick<OccasionCatalogPageProps, "searchParams">) {
  return <OccasionCatalogPage occasion="him" searchParams={searchParams} />;
}
