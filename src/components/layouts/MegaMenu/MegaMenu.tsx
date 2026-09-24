import Link from "next/link";
import { ArrowRight } from "lucide-react";
import type { NavigationItem } from "@/config/navigation";

export function MegaMenu({ item }: { item: NavigationItem }) {
  if (!item.groups?.length) return null;
  return (
    <div className="invisible absolute top-full left-1/2 z-50 w-[min(34rem,calc(100vw-2rem))] -translate-x-1/2 translate-y-1.5 pt-2 opacity-0 transition-[opacity,transform,visibility] duration-200 group-focus-within/nav:visible group-focus-within/nav:translate-y-0 group-focus-within/nav:opacity-100 group-hover/nav:visible group-hover/nav:translate-y-0 group-hover/nav:opacity-100">
      <div className="border-border/80 bg-popover/98 grid max-h-[min(70vh,36rem)] grid-cols-[repeat(auto-fit,minmax(12rem,1fr))] gap-8 overflow-y-auto rounded-xl border p-7 shadow-[0_16px_45px_rgb(45_30_23/0.11)] backdrop-blur-xl">
        {item.groups.map((group) => (
          <section
            key={group.title}
            aria-labelledby={`menu-${item.label}-${group.title}`}
          >
            <h3
              id={`menu-${item.label}-${group.title}`}
              className="text-caption text-muted-foreground mb-3 font-semibold tracking-wider uppercase"
            >
              {group.title}
            </h3>
            <div className="grid auto-cols-48 grid-flow-col gap-6">
              {Array.from(
                { length: Math.ceil(group.links.length / 4) },
                (_, i) => group.links.slice(i * 4, i * 4 + 4)
              ).map((column, columnIndex) => (
                <ul key={columnIndex} className="space-y-1">
                  {column.map((link) => (
                    <li key={link.href}>
                      <Link
                        href={link.href}
                        className="text-small text-muted-foreground hover:text-foreground flex min-h-10 items-center rounded-md py-1 font-medium transition-colors"
                      >
                        {link.label}
                      </Link>
                    </li>
                  ))}
                </ul>
              ))}
            </div>
          </section>
        ))}
        <Link
          href={item.href}
          className="text-small text-primary group/all border-border col-span-full inline-flex min-h-10 items-center gap-2 border-t pt-5 font-medium"
        >
          Explore all {item.label}
          <ArrowRight
            aria-hidden="true"
            className="size-4 transition-transform group-hover/all:translate-x-0.5"
          />
        </Link>
      </div>
    </div>
  );
}
