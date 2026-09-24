import Image from "next/image";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { SectionHeading } from "../SectionHeading";

const giftCollections = [
  {
    title: "Gifts For Her",
    description:
      "Thoughtful keepsakes and handcrafted treasures made to celebrate her beautifully.",
    href: "/occasions/gifts-for-her",
    image: "/images/gifts-for-loved-ones/gifts-for-her.webp",
    alt: "A curated arrangement of handcrafted gifts for her",
  },
  {
    title: "Gifts For Him",
    description:
      "Distinctive, personal gifts crafted for the moments and stories that matter to him.",
    href: "/occasions/gifts-for-him",
    image: "/images/gifts-for-loved-ones/gifts-for-him.webp",
    alt: "A curated arrangement of handcrafted gifts for him",
  },
] as const;

export function Gifts() {
  return (
    <section className="section bg-muted" aria-labelledby="gifts-title">
      <div className="container-wrapper">
        <SectionHeading
          id="gifts-title"
          eyebrow="Gifts for every story"
          title="Thoughtfully chosen, just for them."
          copy="Discover considered collections made to turn a beautiful gesture into a lasting memory."
          align="center"
        />

        <div className="grid gap-5 md:grid-cols-2 lg:gap-6">
          {giftCollections.map((collection) => (
            <Link
              key={collection.href}
              href={collection.href}
              className="group shadow-card hover:shadow-dropdown focus-visible:ring-ring relative isolate aspect-[4/5] overflow-hidden rounded-xl transition-[transform,box-shadow] duration-500 ease-out hover:-translate-y-1 focus-visible:ring-2 focus-visible:ring-offset-4 focus-visible:outline-none sm:rounded-2xl md:aspect-[3/4] lg:aspect-[5/4]"
            >
              <Image
                src={collection.image}
                alt={collection.alt}
                fill
                sizes="(max-width: 767px) 100vw, (max-width: 1439px) 50vw, 688px"
                className="object-cover transition-transform duration-700 ease-out group-hover:scale-[1.04]"
              />

              <span
                aria-hidden
                className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/35 to-black/10 transition-colors duration-500 group-hover:from-black/95 group-hover:via-black/50"
              />

              <div className="relative flex h-full flex-col justify-end p-6 text-white sm:p-8 lg:p-10">
                <h3 className="font-display text-h2 text-balance">
                  {collection.title}
                </h3>
                <p className="text-body mt-3 max-w-md text-white/80 sm:mt-4">
                  {collection.description}
                </p>
                <span className="button-base bg-surface text-foreground mt-6 w-fit px-5 sm:mt-7">
                  Explore Collection
                  <ArrowRight
                    aria-hidden
                    className="text-primary size-4 transition-transform duration-300 group-hover:translate-x-1"
                  />
                </span>
              </div>
            </Link>
          ))}
        </div>
      </div>
    </section>
  );
}
