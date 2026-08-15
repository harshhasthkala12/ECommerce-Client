import { CategoryCards } from "../CategoryCards/CategoryCards";
import { SectionHeading } from "../SectionHeading";

export function OccasionCollections() {
  return (
    <section className="section bg-muted" aria-labelledby="occasion-title">
      <div className="container-wrapper">
        <SectionHeading
          eyebrow="Shop the moment"
          title="Every occasion, made more meaningful."
          copy="Find a thoughtful starting point for every celebration."
        />
        {/* TODO: Add an occasion-specific endpoint/flag if occasions must differ from categories. */}
        <CategoryCards variant="occasion" />
      </div>
    </section>
  );
}
