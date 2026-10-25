import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { ArrowUpRight } from "lucide-react";

export const metadata: Metadata = {
  title: "Gifts by Occasion",
  description:
    "Find personalized and handcrafted gifts for the people and occasions that matter.",
  alternates: { canonical: "/occasions" },
  robots: { index: true, follow: true },
};

const collections = [
  {
    name: "Gifts For Her",
    description: "Thoughtful handmade and personalized gifts for her.",
    href: "/occasions/gifts-for-her",
    image: "/images/gifts-for-loved-ones/gifts-for-her.webp",
  },
  {
    name: "Gifts For Him",
    description: "Personalized keepsakes and handcrafted gifts for him.",
    href: "/occasions/gifts-for-him",
    image: "/images/gifts-for-loved-ones/gifts-for-him.webp",
  },
] as const;

export default function OccasionsPage() {
  return (
    <main className="container-wrapper pb-24 sm:pb-32">
      <nav
        aria-label="Breadcrumb"
        className="text-muted-foreground pt-6 text-xs"
      >
        <ol className="flex items-center gap-2">
          <li>
            <Link
              href="/"
              className="hover:text-foreground inline-flex min-h-11 items-center"
            >
              Home
            </Link>
          </li>
          <li aria-hidden>/</li>
          <li aria-current="page" className="text-foreground">
            Occasions
          </li>
        </ol>
      </nav>

      <header className="max-w-3xl pt-12 pb-14 sm:pt-16 sm:pb-20">
        <p className="text-primary text-xs font-semibold tracking-[0.18em] uppercase">
          Gifts with meaning
        </p>
        <h1 className="font-display mt-4 text-[clamp(3.25rem,8vw,7rem)] leading-[0.95]">
          Shop by Occasion
        </h1>
        <p className="text-muted-foreground mt-6 max-w-2xl text-base leading-7 sm:text-lg sm:leading-8">
          Find handcrafted and personalized gifts chosen for the people who make
          every moment worth celebrating.
        </p>
      </header>

      <section
        aria-labelledby="occasion-collections"
        className="grid gap-8 md:grid-cols-2"
      >
        <h2 id="occasion-collections" className="sr-only">
          Occasion collections
        </h2>
        {collections.map((collection, index) => (
          <article key={collection.href} className="group">
            <Link href={collection.href} className="block rounded-2xl">
              <div className="bg-muted relative aspect-[4/3] overflow-hidden rounded-2xl">
                <Image
                  src={collection.image}
                  alt={`${collection.name} collection`}
                  fill
                  priority={index === 0}
                  sizes="(max-width: 767px) 100vw, 50vw"
                  className="object-cover transition-transform duration-500 group-hover:scale-[1.025]"
                />
                <span className="bg-surface text-foreground shadow-soft center absolute top-4 right-4 size-11 rounded-full">
                  <ArrowUpRight aria-hidden className="size-4" />
                </span>
              </div>
              <h2 className="font-display mt-5 text-3xl">{collection.name}</h2>
              <p className="text-muted-foreground mt-2 leading-7">
                {collection.description}
              </p>
            </Link>
          </article>
        ))}
      </section>
    </main>
  );
}
