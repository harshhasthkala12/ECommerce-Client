import Link from "next/link";
import { ArrowUpRight } from "lucide-react";

type Props = {
  id?: string;
  eyebrow: string;
  title: string;
  copy?: string;
  href?: string;
  linkLabel?: string;
  align?: "left" | "center";
};

export function SectionHeading({
  id,
  eyebrow,
  title,
  copy,
  href,
  linkLabel = "View all",
  align = "left",
}: Props) {
  return (
    <div
      className={`mb-8 flex flex-col gap-5 sm:mb-10 md:mb-14 md:flex-row md:items-end md:justify-between ${align === "center" ? "text-center md:block" : ""}`}
    >
      <div className={align === "center" ? "mx-auto max-w-2xl" : "max-w-2xl"}>
        <p className="text-caption text-primary mb-3 font-semibold tracking-[0.18em] uppercase">
          {eyebrow}
        </p>
        <h2
          id={id}
          className="font-display text-h2 text-foreground text-balance"
        >
          {title}
        </h2>
        {copy ? (
          <p className="text-body-lg text-muted-foreground mt-4 max-w-xl">
            {copy}
          </p>
        ) : null}
      </div>
      {href ? (
        <Link
          href={href}
          className="group border-border text-small text-foreground hover:border-primary hover:text-primary inline-flex min-h-11 shrink-0 items-center gap-2 self-start border-b font-semibold transition-colors md:self-auto"
        >
          {linkLabel}
          <ArrowUpRight
            aria-hidden
            className="size-4 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5"
          />
        </Link>
      ) : null}
    </div>
  );
}
