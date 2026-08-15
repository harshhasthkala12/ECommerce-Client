import { SectionHeading } from "../SectionHeading";

export function Testimonials() {
  return (
    <section
      className="section container-wrapper"
      aria-labelledby="testimonials-title"
    >
      <SectionHeading
        eyebrow="Gifted with love"
        title="A little joy, in their words."
        align="center"
      />
      {/* TODO: Connect testimonials when the backend exposes a reviews/testimonials endpoint. */}
      <div className="border-border bg-surface text-small text-muted-foreground rounded-xl border px-6 py-12 text-center">
        Customer stories will appear here soon.
      </div>
    </section>
  );
}
