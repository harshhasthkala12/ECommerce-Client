import type { ProductAttribute, ProductCustomization } from "@/types";

const capabilityLabels: Array<[keyof ProductCustomization, string]> = [
  ["text", "Personalized text"],
  ["images", "Custom images"],
  ["spotifyLink", "Spotify link"],
];

export function Customization({
  customization,
  attributes,
}: {
  customization: ProductCustomization;
  attributes: ProductAttribute[];
}) {
  const capabilities = capabilityLabels.filter(([capability]) =>
    customization[capability],
  );
  const rows = [
    ...attributes.map((item) => [item.name, item.values.join(", ")] as const),
    ...capabilities.map(([, label]) => [label, "Available"] as const),
  ];

  if (!rows.length) return null;

  return (
    <section
      aria-labelledby="customization-title"
      className="border-border border-y py-16 sm:py-20"
    >
      <div className="grid gap-10 lg:grid-cols-[1fr_2fr]">
        <div>
          <p className="text-muted-foreground text-xs font-medium tracking-[0.16em] uppercase">
            Details
          </p>
          <h2 id="customization-title" className="font-display mt-3 text-3xl">
            Customization
          </h2>
        </div>
        <dl>
          {rows.map(([name, value]) => (
            <div
              key={`${name}-${value}`}
              className="border-border grid grid-cols-[minmax(7rem,1fr)_2fr] gap-6 border-b py-4 first:pt-0 last:border-0"
            >
              <dt className="text-muted-foreground text-sm">{name}</dt>
              <dd className="text-sm font-medium">{value}</dd>
            </div>
          ))}
        </dl>
      </div>
    </section>
  );
}
