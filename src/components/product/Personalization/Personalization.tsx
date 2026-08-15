import { PencilRuler } from "lucide-react";

export function Personalization() {
  return (
    <section
      aria-labelledby="personalization-title"
      className="bg-foreground text-background my-16 overflow-hidden rounded-2xl p-7 sm:p-12"
    >
      <PencilRuler aria-hidden className="size-6" strokeWidth={1.4} />
      <p className="mt-10 text-xs font-medium tracking-[0.18em] uppercase opacity-60">
        Personal, by design
      </p>
      <h2
        id="personalization-title"
        className="font-display mt-3 max-w-2xl text-3xl sm:text-4xl"
      >
        A piece that becomes entirely yours.
      </h2>
      <p className="mt-5 max-w-2xl text-sm leading-7 opacity-70">
        Selected products can be tailored with names, dates, photographs, or a
        personal message. Guided customization will be available here soon.
      </p>
      <span className="mt-7 inline-flex rounded-full border border-current px-4 py-2 text-xs opacity-60">
        Customization tools coming soon
      </span>
    </section>
  );
}
