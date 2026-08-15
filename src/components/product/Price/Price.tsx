const currency = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  maximumFractionDigits: 0,
});

export function Price({
  price,
  compareAtPrice,
}: {
  price: number;
  compareAtPrice?: number;
}) {
  const discounted = Boolean(compareAtPrice && compareAtPrice > price);
  return (
    <div
      className="flex flex-wrap items-baseline gap-x-3 gap-y-1"
      aria-label="Product price"
    >
      <span className="text-foreground text-2xl font-medium tracking-tight">
        {currency.format(price)}
      </span>
      {discounted ? (
        <del className="text-muted-foreground text-sm">
          {currency.format(compareAtPrice!)}
        </del>
      ) : null}
      {discounted ? (
        <span className="text-success text-xs font-semibold tracking-wide uppercase">
          Save {currency.format(compareAtPrice! - price)}
        </span>
      ) : null}
    </div>
  );
}
