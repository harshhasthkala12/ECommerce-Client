import { Price } from "../Price/Price";

export function StickyMobileCTA({
  name,
  price,
  compareAtPrice,
  available,
  added,
  onAdd,
}: {
  name: string;
  price: number;
  compareAtPrice?: number;
  available: boolean;
  added: boolean;
  onAdd: () => void;
}) {
  return (
    <div className="bg-surface border-border fixed inset-x-0 bottom-0 z-40 flex gap-3 border-t p-3 pb-[max(.75rem,env(safe-area-inset-bottom))] sm:hidden">
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-medium">{name}</p>
        <Price price={price} compareAtPrice={compareAtPrice} />
      </div>
      <button
        type="button"
        onClick={onAdd}
        disabled={!available}
        className="button-base bg-foreground text-background min-w-36 rounded-full disabled:opacity-40"
      >
        {added ? "Added" : available ? "Add to bag" : "Unavailable"}
      </button>
    </div>
  );
}
