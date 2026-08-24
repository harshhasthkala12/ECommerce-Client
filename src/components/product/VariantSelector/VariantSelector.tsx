"use client";

import type { ProductVariant } from "@/types";

const label = (name: string) =>
  name.replace(/[-_]/g, " ").replace(/\b\w/g, (letter) => letter.toUpperCase());
const displayValue = (value: string) => value.replace(/\s*[xX]\s*/g, "×");

export function VariantSelector({ variants, selectedVariant, onSelect }: {
  variants: ProductVariant[];
  selectedVariant?: ProductVariant;
  onSelect: (variant: ProductVariant) => void;
}) {
  const activeVariants = variants.filter((variant) => variant.isActive);
  const attributeNames = [...new Set(variants.flatMap((variant) => Object.keys(variant.attributes)))];
  if (!attributeNames.length) return null;

  const matchingVariant = (attribute: string, value: string) => {
    const requested = { ...(selectedVariant?.attributes ?? {}), [attribute]: value };
    return activeVariants.find((variant) =>
      attributeNames.every((name) => variant.attributes[name] === requested[name]),
    ) ?? activeVariants.find((variant) => variant.attributes[attribute] === value);
  };

  return <div className="space-y-6">
    {attributeNames.map((attribute) => {
      const values = [...new Set(variants.map((variant) => variant.attributes[attribute]).filter((value): value is string => Boolean(value)))];
      return <fieldset key={attribute}>
        <legend className="text-xs font-semibold tracking-[0.12em] uppercase">{label(attribute)}</legend>
        <div className="mt-3 flex flex-wrap gap-2">
          {values.map((value) => {
            const match = matchingVariant(attribute, value);
            return <button key={value} type="button" disabled={!match} aria-pressed={selectedVariant?.attributes[attribute] === value} onClick={() => { if (match) onSelect(match); }} className="border-border hover:border-foreground aria-pressed:border-foreground aria-pressed:bg-foreground aria-pressed:text-background min-h-11 rounded-full border px-4 text-sm transition-colors disabled:cursor-not-allowed disabled:opacity-40">{displayValue(value)}</button>;
          })}
        </div>
      </fieldset>;
    })}
  </div>;
}
