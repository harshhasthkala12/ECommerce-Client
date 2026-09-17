import Image from "next/image";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { homeImages } from "../content";
import { categoryHref } from "@/lib/category";

export function PersonalizedBanner() {
  return (
    <section
      className="container-wrapper section"
      aria-labelledby="personal-title"
    >
      <div className="relative min-h-[32rem] overflow-hidden rounded-xl sm:min-h-[36rem] sm:rounded-2xl">
        <Image
          src={homeImages.hero}
          alt="Personalized gifts styled with handmade paper and warm brass details"
          fill
          sizes="100vw"
          className="object-cover object-[68%_center] sm:object-[72%_center]"
        />
        <div className="from-foreground/85 via-foreground/55 absolute inset-0 bg-gradient-to-r to-transparent" />
        <div className="text-primary-foreground relative flex min-h-[32rem] max-w-xl flex-col justify-center p-5 min-[375px]:p-7 sm:min-h-[36rem] sm:p-12 lg:p-16">
          <p className="text-caption mb-4 font-semibold tracking-[0.18em] uppercase opacity-80">
            Made for one, unlike any other
          </p>
          <h2 id="personal-title" className="font-display text-h1 text-balance">
            Turn a favourite memory into something they can hold.
          </h2>
          <p className="text-body-lg mt-5 max-w-md opacity-85">
            Names, dates, photographs and little details—beautifully brought
            together by hand.
          </p>
          <Link
            href={categoryHref("personalized")}
            className="button-base bg-surface text-foreground hover:bg-background mt-8 w-full self-start px-6 min-[390px]:w-auto"
          >
            Create your gift <ArrowRight aria-hidden className="size-4" />
          </Link>
        </div>
      </div>
    </section>
  );
}
