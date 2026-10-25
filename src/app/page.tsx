import type { Metadata } from "next";
import {
  BrandStory,
  FeaturedCategories,
  FeaturedProducts,
  Hero,
  NewArrivals,
  Gifts,
  Testimonials,
} from "@/components/home";

export const metadata: Metadata = {
  title: { absolute: "Harsh Hasthkala | Personalized Handcrafted Gifts" },
  description:
    "Discover premium handmade, personalized, corporate and festival gifts crafted in India by Harsh Hasthkala.",
  alternates: { canonical: "/" },
  robots: { index: true, follow: true },
};

export default function Home() {
  return (
    <>
      <Hero />
      <FeaturedCategories />
      <BrandStory />
      <FeaturedProducts />
      <NewArrivals />
      <Gifts />
      {/* <OccasionCollections /> */}
      <Testimonials />
    </>
  );
}
