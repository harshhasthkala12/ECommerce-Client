import Link from "next/link";

export function HamperHero() {
  return (
    <>
      <nav
        aria-label="Breadcrumb"
        className="text-muted-foreground pt-6 text-xs"
      >
        <ol className="flex items-center gap-2">
          <li>
            <Link
              href="/"
              className="hover:text-foreground inline-flex min-h-11 items-center transition-colors"
            >
              Home
            </Link>
          </li>
          <li aria-hidden>/</li>
          <li aria-current="page" className="text-foreground">
            Hampers
          </li>
        </ol>
      </nav>

      <header className="border-border grid gap-7 border-b pt-8 pb-12 sm:pt-12 sm:pb-16 lg:grid-cols-[minmax(0,1.1fr)_minmax(20rem,.9fr)] lg:items-end lg:gap-16">
        <div>
          <p className="text-primary text-xs font-semibold tracking-[0.18em] uppercase">
            Gifts, gathered with care
          </p>
          <h1 className="font-display mt-4 text-[clamp(3rem,7vw,6.25rem)] leading-[0.95] text-balance">
            Curated Hampers
          </h1>
        </div>
        <div className="lg:pb-2">
          <p className="text-muted-foreground max-w-xl text-base leading-7 sm:text-lg sm:leading-8">
            Thoughtfully composed gift hampers, made to bring warmth, delight,
            and a personal touch to every celebration.
          </p>
          <div className="border-primary/35 mt-7 flex items-center gap-3 border-l-2 pl-4 text-sm">
            <span className="text-foreground font-medium">
              For milestones, festivals, and just-because moments
            </span>
          </div>
        </div>
      </header>
    </>
  );
}
