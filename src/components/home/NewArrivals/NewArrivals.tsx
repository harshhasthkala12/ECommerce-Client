import { SectionHeading } from "../SectionHeading";
import { ProductShelf } from "../ProductShelf/ProductShelf";

export function NewArrivals() {
  return (
    <section
      className="section container-wrapper"
      aria-labelledby="arrivals-title"
    >
      <SectionHeading
        id="arrivals-title"
        eyebrow="Just arrived"
        title="New stories, waiting to be gifted."
        href="/products?sort=newest"
        linkLabel="Shop new arrivals"
      />
      <ProductShelf kind="new" />
    </section>
  );
}
