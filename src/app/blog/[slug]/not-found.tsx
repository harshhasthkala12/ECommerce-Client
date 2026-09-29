import Link from "next/link";

export default function BlogNotFound() {
  return (
    <section className="container-wrapper center min-h-[60vh] py-20 text-center">
      <div className="max-w-md">
        <p className="text-muted-foreground text-xs font-medium tracking-[0.18em] uppercase">
          Article not found
        </p>
        <h1 className="font-display mt-4 text-4xl">
          This story isn’t available.
        </h1>
        <p className="text-muted-foreground mt-5 leading-7">
          It may have moved or is no longer published. Explore our latest
          gifting inspiration instead.
        </p>
        <Link
          href="/blog"
          className="button-base bg-foreground text-background mt-8 rounded-full px-7"
        >
          Browse the blog
        </Link>
      </div>
    </section>
  );
}
