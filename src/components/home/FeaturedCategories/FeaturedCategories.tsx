import { CategoryCards } from "../CategoryCards/CategoryCards";
import { SectionHeading } from "../SectionHeading";

export function FeaturedCategories() {
  return (
    <section
      className="section container-wrapper"
      aria-labelledby="categories-title"
    >
      <SectionHeading
        eyebrow="Shop by collection"
        title="A thoughtful gift starts here."
        copy="From one-of-a-kind keepsakes to beautifully composed hampers, find something that feels just right."
      />
      <CategoryCards variant="featured" />
    </section>
  );
}
