import Image from "next/image";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { homeImages } from "../content";

export function BrandStory() {
  return (
    <section
      className="section-lg bg-muted overflow-hidden"
      aria-labelledby="story-title"
    >
      <div className="container-wrapper grid items-center gap-9 sm:gap-12 lg:grid-cols-2 lg:gap-20">
        <div className="relative mx-auto aspect-[4/5] w-full max-w-xl overflow-hidden rounded-2xl">
          <Image
            src={homeImages.story}
            alt="An artisan carefully tying ribbon around a handmade gift box"
            fill
            sizes="(max-width: 1024px) 100vw, 50vw"
            className="object-cover"
          />
          <div className="bg-surface/90 shadow-soft absolute right-4 bottom-4 left-4 rounded-lg px-4 py-3 backdrop-blur sm:right-auto sm:bottom-5 sm:left-5 sm:px-5 sm:py-4">
            <p className="font-display text-h4">Made by hand</p>
            <p className="text-small text-muted-foreground mt-1">
              Finished with intention
            </p>
          </div>
        </div>
        <div className="max-w-xl">
          <p className="text-caption text-primary mb-4 font-semibold tracking-[0.18em] uppercase">
            The Harsh Hasthkala story
          </p>
          <h2 id="story-title" className="font-display text-h1 text-balance">
            Crafted slowly. Remembered for years.
          </h2>
          <p className="text-body-lg text-muted-foreground mt-7">
            We believe a meaningful gift is more than an object—it is a feeling
            made tangible. Each piece is shaped by skilled hands, personalised
            with care, and wrapped to make the first impression unforgettable.
          </p>
          <p className="text-body text-muted-foreground mt-5">
            Rooted in Indian craft and designed for modern celebrations, our
            gifts bring warmth, detail and a little wonder to life’s most
            meaningful moments.
          </p>
          <Link
            href="/about"
            className="group text-small text-foreground mt-8 inline-flex items-center gap-2 font-semibold"
          >
            Discover our craft{" "}
            <ArrowRight
              aria-hidden
              className="size-4 transition-transform group-hover:translate-x-1"
            />
          </Link>
        </div>
      </div>
    </section>
  );
}
