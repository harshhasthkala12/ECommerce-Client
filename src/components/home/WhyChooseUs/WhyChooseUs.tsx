import { Gem, Headphones, PackageCheck, WandSparkles } from "lucide-react";

const values = [
  {
    icon: WandSparkles,
    title: "Personal, by design",
    copy: "Made around your names, memories and moments.",
  },
  {
    icon: Gem,
    title: "Crafted with care",
    copy: "Thoughtful materials and a meticulous handmade finish.",
  },
  {
    icon: PackageCheck,
    title: "Beautifully protected",
    copy: "Premium presentation, securely packed for its journey.",
  },
  {
    icon: Headphones,
    title: "Here when you need us",
    copy: "Warm, human support from choosing to delivery.",
  },
] as const;

export function WhyChooseUs() {
  return (
    <section
      className="border-border bg-surface border-y py-12 sm:py-14"
      aria-label="Why choose Harsh Hasthkala"
    >
      <div className="container-wrapper grid gap-4 sm:grid-cols-2 sm:gap-6 lg:grid-cols-4">
        {values.map(({ icon: Icon, title, copy }) => (
          <div
            key={title}
            className="group border-border bg-background flex gap-4 rounded-xl border p-5 sm:border-0 sm:bg-transparent sm:p-0"
          >
            <span className="center bg-muted text-primary size-11 shrink-0 rounded-full transition-transform motion-safe:[@media(hover:hover)]:group-hover:-translate-y-1">
              <Icon aria-hidden className="size-5" />
            </span>
            <div>
              <h3 className="text-foreground font-semibold">{title}</h3>
              <p className="text-small text-muted-foreground mt-1">{copy}</p>
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}
