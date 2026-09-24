import type { Metadata } from "next";
import {
  BrandStory,
  FeaturedCategories,
  FeaturedProducts,
  Hero,
  NewArrivals,
  PersonalizedBanner,
  Gifts,
  Testimonials,
} from "@/components/home";

export const metadata: Metadata = {
  title: "Harsh Hasthkala",
  description:
    "Discover premium handmade, personalized, corporate and festival gifts crafted in India by Harsh Hasthkala.",
};

export default function Home() {
  return (
    <>
      <Hero />
      <FeaturedCategories />
      <BrandStory />
      <FeaturedProducts />

      <div className="hidden lg:block">
        <PersonalizedBanner />
      </div>

      <NewArrivals />
      <Gifts />
      {/* <OccasionCollections /> */}
      <Testimonials />
    </>
  );
}