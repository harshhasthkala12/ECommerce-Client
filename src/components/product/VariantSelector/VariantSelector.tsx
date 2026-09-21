"use client";

import type { ProductVariant } from "@/types";
import { getSelectableVariants } from "@/lib/product";

const label = (name: string) =>
  name.replace(/[-_]/g, " ").replace(/\b\w/g, (letter) => letter.toUpperCase());
const displayValue = (value: string) => value.replace(/\s*[xX]\s*/g, "×");

export function VariantSelector({
  variants,
  selectedVariant,
  onSelect,
}: {
  variants: ProductVariant[];
  selectedVariant?: ProductVariant;
  onSelect: (variant: ProductVariant) => void;
}) {
  const activeVariants = variants.filter((variant) => variant.isActive);
  const selectableVariants = getSelectableVariants(variants);
  const attributeNames = [
    ...new Set(
      activeVariants.flatMap((variant) =>
        Object.keys(variant.attributes ?? {}),
      ),
    ),
  ];
  if (!activeVariants.length) return null;

  const matchingVariant = (attribute: string, value: string) => {
    const requested = {
      ...(selectedVariant?.attributes ?? {}),
      [attribute]: value,
    };
    const exact = selectableVariants.find((variant) =>
      attributeNames.every(
        (name) => variant.attributes[name] === requested[name],
      ),
    );
    if (exact) return exact;
    // Earlier attributes constrain later groups. Changing an earlier group resets
    // incompatible later choices to a real active variant rather than keeping stale UI.
    const earlier = attributeNames.slice(0, attributeNames.indexOf(attribute));
    return selectableVariants.find(
      (variant) =>
        variant.attributes[attribute] === value &&
        earlier.every(
          (name) =>
            selectedVariant?.attributes[name] === undefined ||
            variant.attributes[name] === selectedVariant.attributes[name],
        ),
    );
  };

  const namedOptions = selectableVariants.filter((variant) =>
    attributeNames.every(
      (name) => variant.attributes[name] === selectedVariant?.attributes[name],
    ),
  );

  return (
    <div className="space-y-6">
      {attributeNames.map((attribute) => {
        const values = [
          ...new Set(
            activeVariants
              .map((variant) => variant.attributes[attribute])
              .filter((value): value is string => Boolean(value)),
          ),
        ];
        return (
          <fieldset key={attribute}>
            <legend className="text-xs font-semibold tracking-[0.12em] uppercase">
              {label(attribute)}
            </legend>
            <div className="mt-3 flex flex-wrap gap-2">
              {values.map((value) => {
                const match = matchingVariant(attribute, value);
                return (
                  <button
                    key={value}
                    type="button"
                    disabled={!match}
                    aria-pressed={
                      selectedVariant?.attributes[attribute] === value
                    }
                    onClick={() => {
                      if (match) onSelect(match);
                    }}
                    className="border-border hover:border-foreground aria-pressed:border-foreground aria-pressed:bg-foreground aria-pressed:text-background min-h-11 rounded-full border px-4 text-sm transition-colors disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    {displayValue(value)}
                  </button>
                );
              })}
            </div>
          </fieldset>
        );
      })}
      {!attributeNames.length || namedOptions.length > 1 ? (
        <fieldset>
          <legend className="text-xs font-semibold tracking-[0.12em] uppercase">
            Option
          </legend>
          <div className="mt-3 flex flex-wrap gap-2">
            {(!attributeNames.length ? selectableVariants : namedOptions).map(
              (variant) => (
                <button
                  key={variant.sku}
                  type="button"
                  aria-pressed={selectedVariant?.sku === variant.sku}
                  onClick={() => onSelect(variant)}
                  className="border-border hover:border-foreground aria-pressed:border-foreground aria-pressed:bg-foreground aria-pressed:text-background min-h-11 rounded-full border px-4 text-sm transition-colors"
                >
                  {variant.name}
                </button>
              ),
            )}
          </div>
        </fieldset>
      ) : null}
    </div>
  );
}
