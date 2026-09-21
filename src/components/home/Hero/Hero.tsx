import Link from "next/link";
import { ArrowRight, Sparkles } from "lucide-react";
import { HeroBanner } from "./HeroBanner";
import { categoryHref } from "@/lib/category";

export function Hero() {
  return (
    <section
      className="container-wrapper py-3 sm:py-4 md:py-6"
      aria-labelledby="hero-title"
    >
      <div className="bg-muted relative grid overflow-hidden rounded-xl sm:rounded-2xl lg:min-h-[38rem] lg:grid-cols-[0.86fr_1.14fr]">
        <div className="relative z-10 flex flex-col justify-center px-5 py-10 min-[375px]:px-6 min-[390px]:py-12 sm:px-10 lg:px-14 xl:px-20">
          <div className="animate-fade-up">
            <p className="text-caption text-primary mb-4 flex items-center gap-2 font-semibold tracking-[0.16em] uppercase sm:mb-5 sm:tracking-[0.2em]">
              <Sparkles aria-hidden className="size-4" /> Crafted in India, made
              for you
            </p>
            <h1
              id="hero-title"
              className="font-display text-display text-foreground max-w-xl text-balance"
            >
              Gifts that hold a piece of your story.
            </h1>
            <p className="text-body-lg text-muted-foreground mt-6 max-w-md">
              Personalised keepsakes and beautifully considered hampers,
              handcrafted to make every occasion feel rare.
            </p>
            <div className="mt-8 flex flex-col gap-3 min-[390px]:flex-row sm:mt-9">
              <Link
                href="/products"
                className="button-base bg-primary text-primary-foreground shadow-button hover:bg-primary-hover w-full px-5 min-[390px]:w-auto sm:px-6"
              >
                Shop gifts <ArrowRight aria-hidden className="size-4" />
              </Link>
              <Link
                href={categoryHref("personalized", 1)}
                className="button-base border-border bg-surface text-foreground hover:bg-background w-full border px-5 min-[390px]:w-auto sm:px-6"
              >
                Explore personalisation
              </Link>
            </div>
            <p className="text-caption text-muted-foreground mt-7 leading-relaxed sm:text-sm">
              Thoughtfully made · Securely packed · Delivered across India
            </p>
          </div>
        </div>
        <div className="relative aspect-[4/5] min-h-0 sm:aspect-[5/4] lg:aspect-auto lg:min-h-full">
          <HeroBanner />
        </div>
        <span
          aria-hidden
          className="border-primary/15 absolute -top-12 left-[42%] size-36 rounded-full border"
        />
      </div>
    </section>
  );
}
