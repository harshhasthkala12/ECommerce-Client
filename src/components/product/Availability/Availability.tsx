export function Availability({ available }: { available: boolean }) {
  return (
    <p
      className={`inline-flex items-center gap-2 text-xs font-medium ${available ? "text-success" : "text-muted-foreground"}`}
    >
      <span
        aria-hidden
        className={`size-1.5 rounded-full ${available ? "bg-success" : "bg-muted-foreground"}`}
      />
      {available ? "In stock · Ready to be crafted" : "Currently unavailable"}
    </p>
  );
}
