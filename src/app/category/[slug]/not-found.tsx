import Link from "next/link";

export default function CategoryNotFound() {
  return (
    <main className="container-wrapper flex min-h-[60vh] items-center justify-center py-20">
      <div className="max-w-lg text-center">
        <p className="text-primary text-xs font-semibold tracking-[0.18em] uppercase">
          Collection not found
        </p>
        <h1 className="font-display mt-4 text-4xl sm:text-5xl">
          This collection has moved
        </h1>
        <p className="text-muted-foreground mt-5 leading-7">
          The category you’re looking for may no longer be available. Explore
          all our collections to find something meaningful.
        </p>
        <Link
          href="/categories"
          className="button-base bg-foreground text-background mt-8 rounded-full"
        >
          Browse categories
        </Link>
      </div>
    </main>
  );
}
