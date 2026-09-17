import { SectionHeading } from "../SectionHeading";
import { ProductShelf } from "../ProductShelf/ProductShelf";

export function FeaturedProducts() {
  return (
    <section
      className="section container-wrapper"
      aria-labelledby="featured-title"
    >
      <SectionHeading
        id="featured-title"
        eyebrow="Loved most"
        title="Gifts worth remembering."
        copy="Handpicked pieces for the people and moments that matter."
        href="/products?featured=true"
      />
      <ProductShelf kind="featured" />
    </section>
  );
}
