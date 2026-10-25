import type { Metadata } from "next";
import { HamperGrid, HamperHero } from "@/components/hamper";
import { mockHampers } from "@/data/hampers";

export const metadata: Metadata = {
  title: { absolute: "Gift Hampers | Harsh Hasthkala" },
  description:
    "Explore thoughtfully curated gift hampers from Harsh Hasthkala, made for celebrations, milestones, and meaningful everyday moments.",
};

export default function HampersPage() {
  const hampers = mockHampers.filter((hamper) => hamper.isAvailable);

  return (
    <main className="container-wrapper pb-24 sm:pb-32">
      <HamperHero />

      <section
        className="pt-14 sm:pt-20"
        aria-labelledby="hamper-collection-title"
      >
        <div className="mb-9 flex items-end justify-between gap-6 sm:mb-12">
          <div>
            <p className="text-muted-foreground text-xs font-medium tracking-[0.14em] uppercase">
              {hampers.length} {hampers.length === 1 ? "hamper" : "hampers"}
            </p>
            <h2
              id="hamper-collection-title"
              className="font-display mt-3 text-3xl sm:text-4xl"
            >
              Our Hampers
            </h2>
            <p className="text-muted-foreground mt-3 max-w-xl text-sm leading-6 sm:text-base sm:leading-7">
              Beautifully paired keepsakes and personal details, ready to make
              someone’s day feel a little more special.
            </p>
          </div>
          <div
            aria-hidden
            className="border-border mb-2 hidden flex-1 border-t sm:block"
          />
        </div>

        <HamperGrid hampers={hampers} />
      </section>
    </main>
  );
}
