import { CategoryCards } from "../CategoryCards/CategoryCards";
import { SectionHeading } from "../SectionHeading";

export function OccasionCollections() {
  return (
    <section className="section bg-muted" aria-labelledby="occasion-title">
      <div className="container-wrapper">
        <SectionHeading
          id="occasion-title"
          eyebrow="Shop the moment"
          title="Every occasion, made more meaningful."
          copy="Find a thoughtful starting point for every celebration."
        />
        <CategoryCards level={1} layout="grid" />
      </div>
    </section>
  );
}
