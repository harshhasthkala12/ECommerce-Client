"use client";

import { Filter, Search, X } from "lucide-react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import {
  useId,
  useRef,
  useState,
  type FormEvent,
  type InputHTMLAttributes,
} from "react";
import type { Category } from "@/types";

export interface CatalogFilterValues {
  search: string;
  category: string;
  rating: string;
  available: boolean;
  minPrice: string;
  maxPrice: string;
}

function FilterRadio({
  children,
  ...props
}: InputHTMLAttributes<HTMLInputElement>) {
  return (
    <label className="hover:bg-muted flex min-h-11 cursor-pointer items-center gap-3 rounded-lg px-2 text-sm transition-colors">
      <input type="radio" className="accent-primary size-4" {...props} />
      <span>{children}</span>
    </label>
  );
}

function FilterFields({
  categories,
  values,
  onChange,
  showCategory,
}: {
  categories: Category[];
  values: CatalogFilterValues;
  onChange: (values: CatalogFilterValues) => void;
  showCategory: boolean;
}) {
  const update = <TKey extends keyof CatalogFilterValues>(
    key: TKey,
    value: CatalogFilterValues[TKey],
  ) => onChange({ ...values, [key]: value });

  return (
    <div className="space-y-8">
      <fieldset>
        <legend className="text-sm font-semibold">Search</legend>
        <div className="relative mt-3">
          <Search
            aria-hidden
            className="text-muted-foreground pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2"
          />
          <input
            name="search"
            type="search"
            value={values.search}
            onChange={(event) => update("search", event.target.value)}
            placeholder="Search the collection"
            maxLength={100}
            className="input-base min-h-11 pl-10"
          />
        </div>
      </fieldset>

      {showCategory ? (
        <fieldset>
          <legend className="text-sm font-semibold">Category</legend>
          <div className="mt-3 max-h-64 space-y-1 overflow-y-auto pr-2">
            <FilterRadio
              name="category"
              value=""
              checked={!values.category}
              onChange={() => update("category", "")}
            >
              All categories
            </FilterRadio>
            {categories
              .filter((category) => category.level === 0)
              .map((category) => (
                <FilterRadio
                  key={category.id}
                  name="category"
                  value={category.id}
                  checked={values.category === category.id}
                  onChange={() => update("category", category.id)}
                >
                  {category.name}
                </FilterRadio>
              ))}
          </div>
        </fieldset>
      ) : null}

      <fieldset>
        <legend className="text-sm font-semibold">Rating</legend>
        <div className="mt-3 space-y-1">
          <FilterRadio
            name="rating"
            value=""
            checked={!values.rating}
            onChange={() => update("rating", "")}
          >
            Any rating
          </FilterRadio>
          {[4, 3, 2, 1].map((rating) => (
            <FilterRadio
              key={rating}
              name="rating"
              value={String(rating)}
              checked={values.rating === String(rating)}
              onChange={() => update("rating", String(rating))}
            >
              {rating}+ stars
            </FilterRadio>
          ))}
        </div>
      </fieldset>

      <fieldset>
        <legend className="text-sm font-semibold">Availability</legend>
        <div className="mt-3 space-y-1">
          <FilterRadio
            name="availability"
            value="all"
            checked={!values.available}
            onChange={() => update("available", false)}
          >
            All products
          </FilterRadio>
          <FilterRadio
            name="availability"
            value="true"
            checked={values.available}
            onChange={() => update("available", true)}
          >
            In stock
          </FilterRadio>
        </div>
      </fieldset>

      <fieldset>
        <legend className="text-sm font-semibold">Price range</legend>
        <div className="mt-3 grid grid-cols-2 gap-3">
          <label className="text-muted-foreground text-xs">
            Minimum
            <input
              name="minPrice"
              type="number"
              min="0"
              inputMode="numeric"
              value={values.minPrice}
              onChange={(event) => update("minPrice", event.target.value)}
              placeholder="₹0"
              className="input-base mt-1 min-h-11"
            />
          </label>
          <label className="text-muted-foreground text-xs">
            Maximum
            <input
              name="maxPrice"
              type="number"
              min="0"
              inputMode="numeric"
              value={values.maxPrice}
              onChange={(event) => update("maxPrice", event.target.value)}
              placeholder="No limit"
              className="input-base mt-1 min-h-11"
            />
          </label>
        </div>
      </fieldset>
    </div>
  );
}

export function ProductFilters({
  categories = [],
  initialValues,
  showCategory = true,
}: {
  categories?: Category[];
  initialValues: CatalogFilterValues;
  showCategory?: boolean;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const dialogRef = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const [values, setValues] = useState(initialValues);

  function apply(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const params = new URLSearchParams(searchParams.toString());
    const nextValues: Record<string, string> = {
      search: values.search.trim(),
      category: showCategory ? values.category : "",
      rating: values.rating,
      available: values.available ? "true" : "",
      minPrice: values.minPrice,
      maxPrice: values.maxPrice,
    };
    Object.entries(nextValues).forEach(([key, value]) =>
      value ? params.set(key, value) : params.delete(key),
    );
    params.delete("page");
    dialogRef.current?.close();
    router.push(params.size ? `${pathname}?${params}` : pathname, {
      scroll: false,
    });
  }

  function clear() {
    dialogRef.current?.close();
    setValues({
      search: "",
      category: "",
      rating: "",
      available: false,
      minPrice: "",
      maxPrice: "",
    });
    router.push(pathname, { scroll: false });
  }

  const fields = (
    <FilterFields
      categories={categories}
      values={values}
      onChange={setValues}
      showCategory={showCategory}
    />
  );
  return (
    <>
      <button
        type="button"
        onClick={() => dialogRef.current?.showModal()}
        className="button-base border-border bg-surface min-h-11 flex-1 border lg:hidden"
      >
        <Filter aria-hidden className="size-4" />
        Filter
      </button>
      <aside className="hidden lg:block" aria-label="Product filters">
        <div className="border-border sticky top-28 border-t pt-6">
          <div className="mb-7 flex items-center justify-between">
            <h2 className="font-display text-2xl">Filter</h2>
            <button
              type="button"
              onClick={clear}
              className="text-muted-foreground hover:text-foreground min-h-11 text-xs underline underline-offset-4"
            >
              Clear all
            </button>
          </div>
          <form onSubmit={apply}>
            {fields}
            <button
              type="submit"
              className="button-base bg-foreground text-background mt-8 w-full rounded-full"
            >
              Apply filters
            </button>
          </form>
        </div>
      </aside>
      <dialog
        ref={dialogRef}
        aria-labelledby={titleId}
        className="bg-surface text-foreground open:animate-fade m-0 h-full max-h-none w-[min(92vw,26rem)] max-w-none self-stretch p-0 shadow-2xl backdrop:bg-black/35 lg:hidden"
      >
        <form onSubmit={apply} className="flex h-full flex-col">
          <header className="border-border flex min-h-16 items-center justify-between border-b px-5">
            <h2 id={titleId} className="font-display text-2xl">
              Filters
            </h2>
            <button
              type="button"
              onClick={() => dialogRef.current?.close()}
              className="center touch-target rounded-full"
              aria-label="Close filters"
            >
              <X aria-hidden className="size-5" />
            </button>
          </header>
          <div className="min-h-0 flex-1 overflow-y-auto px-5 py-6">
            <FilterFields
              categories={categories}
              values={values}
              onChange={setValues}
              showCategory={showCategory}
            />
          </div>
          <footer className="border-border bg-surface grid grid-cols-2 gap-3 border-t p-4">
            <button
              type="button"
              onClick={clear}
              className="button-base border-border border"
            >
              Clear filters
            </button>
            <button
              type="submit"
              className="button-base bg-foreground text-background"
            >
              Apply filters
            </button>
          </footer>
        </form>
      </dialog>
    </>
  );
}
