const currency = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  maximumFractionDigits: 0,
});

export function Price({ price }: { price: number }) {
  return (
    <div
      className="flex flex-wrap items-baseline gap-x-3 gap-y-1"
      aria-label="Product price"
    >
      <span className="text-foreground text-2xl font-medium tracking-tight">
        {currency.format(price)}
      </span>
    </div>
  );
}
