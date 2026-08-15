export function Description({ description }: { description?: string }) {
  if (!description) return null;
  return (
    <section
      aria-labelledby="description-title"
      className="mx-auto max-w-3xl py-16 sm:py-24"
    >
      <p className="text-primary text-xs font-semibold tracking-[0.18em] uppercase">
        The story
      </p>
      <h2
        id="description-title"
        className="font-display mt-4 text-3xl sm:text-4xl"
      >
        Made with meaning
      </h2>
      <div className="text-muted-foreground mt-7 text-base leading-8 whitespace-pre-line">
        {description}
      </div>
    </section>
  );
}
