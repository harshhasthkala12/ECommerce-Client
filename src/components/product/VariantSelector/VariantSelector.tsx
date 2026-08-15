"use client";

import type { ProductVariant } from "@/types";

export function VariantSelector({
  variants,
  selectedSku,
  onSelect,
}: {
  variants: ProductVariant[];
  selectedSku?: string;
  onSelect: (variant: ProductVariant) => void;
}) {
  if (!variants.length) return null;
  return (
    <fieldset>
      <legend className="text-xs font-semibold tracking-[0.12em] uppercase">
        Choose an option
      </legend>
      <div className="mt-3 flex flex-wrap gap-2">
        {variants.map((variant) => (
          <button
            key={variant.sku}
            type="button"
            disabled={!variant.isActive}
            aria-pressed={selectedSku === variant.sku}
            onClick={() => onSelect(variant)}
            className="border-border hover:border-foreground aria-pressed:border-foreground aria-pressed:bg-foreground aria-pressed:text-background min-h-11 rounded-full border px-4 text-sm transition-colors disabled:opacity-40"
          >
            {variant.name}
          </button>
        ))}
      </div>
    </fieldset>
  );
}
