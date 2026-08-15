import type { Metadata } from "next";
import {
  BrandStory,
  FeaturedCategories,
  FeaturedProducts,
  Hero,
  NewArrivals,
  OccasionCollections,
  PersonalizedBanner,
  Testimonials,
  WhyChooseUs,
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
      <WhyChooseUs />
      <PersonalizedBanner />
      <NewArrivals />
      <OccasionCollections />
      <Testimonials />
    </>
  );
}
