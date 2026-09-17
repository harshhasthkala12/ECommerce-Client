import { CategoryCards } from "../CategoryCards/CategoryCards";
import { SectionHeading } from "../SectionHeading";

export function FeaturedCategories() {
  return (
    <section
      className="section container-wrapper"
      aria-labelledby="categories-title"
    >
      <SectionHeading
        id="categories-title"
        eyebrow="Shop by collection"
        title="A thoughtful gift starts here."
        copy="From one-of-a-kind keepsakes to beautifully composed hampers, find something that feels just right."
      />
      <CategoryCards level={0} />
    </section>
  );
}
