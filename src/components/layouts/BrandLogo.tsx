import Image from "next/image";
import Link from "next/link";

export function BrandLogo({ compact = false }: { compact?: boolean }) {
  return (
    <Link
      href="/"
      aria-label="Harsh Hasthkala home"
      className="group inline-flex min-h-11 shrink-0 items-center gap-2.5 rounded-sm"
    >
      <Image
        src="/images/logo-R.png"
        alt=""
        width={36}
        height={36}
        className="size-8 object-contain transition-transform sm:size-9 xl:size-10 motion-safe:[@media(hover:hover)]:group-hover:scale-[1.03]"
      />
      <span className={compact ? "sr-only" : "hidden leading-none sm:block"}>
        <span className="text-foreground font-display block text-base tracking-tight">
          Harsh Hasthkala
        </span>
        <span className="text-muted-foreground mt-1 block text-[0.625rem] tracking-[0.2em] uppercase">
          Crafted with love
        </span>
      </span>
    </Link>
  );
}
