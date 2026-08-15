import Link from "next/link";

export default function ProductNotFound() {
  return (
    <section className="container-wrapper center min-h-[60vh] py-20 text-center">
      <div className="max-w-md">
        <p className="text-muted-foreground text-xs font-medium tracking-[0.18em] uppercase">
          Piece not found
        </p>
        <h1 className="font-display mt-4 text-4xl">
          This creation is no longer here.
        </h1>
        <p className="text-muted-foreground mt-5 leading-7">
          It may have moved, sold out, or returned to the workshop. Discover
          another handcrafted piece from our collection.
        </p>
        <Link
          href="/products"
          className="button-base bg-foreground text-background mt-8 rounded-full px-7"
        >
          Explore the collection
        </Link>
      </div>
    </section>
  );
}
