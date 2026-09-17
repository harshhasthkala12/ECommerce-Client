"use client";

import Image from "next/image";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { SearchIcon } from "lucide-react";
import {
  FormEvent,
  KeyboardEvent,
  Suspense,
  useEffect,
  useId,
  useRef,
  useState,
} from "react";
import { useProducts } from "@/hooks/product";
import {
  getProductPrice,
  getSelectableVariants,
  productCurrency as currency,
} from "@/lib/product";
import { sortProductImages } from "@/types/product";

function SearchSkeleton() {
  return (
    <div className="border-border/80 bg-muted/70 h-11 w-full rounded-full border" />
  );
}

function SearchInput({ initialValue = "" }: { initialValue?: string }) {
  const inputId = useId();
  const listboxId = useId();
  const router = useRouter();
  const rootRef = useRef<HTMLDivElement>(null);
  const [value, setValue] = useState(initialValue);
  const [debouncedQuery, setDebouncedQuery] = useState("");
  const [open, setOpen] = useState(false);
  const [highlighted, setHighlighted] = useState(-1);

  useEffect(() => {
    const query = value.trim();
    const timer = window.setTimeout(() => setDebouncedQuery(query), 300);
    return () => window.clearTimeout(timer);
  }, [value]);

  const query = useProducts(
    { search: debouncedQuery, limit: 5 },
    {
      enabled: debouncedQuery.length > 0,
      staleTime: 30_000,
      retry: 1,
    },
  );
  const products = query.data?.data.data.products ?? [];
  const visible = open && value.trim().length > 0;

  useEffect(() => {
    const close = (event: MouseEvent) => {
      if (
        !(event.target instanceof Node) ||
        !rootRef.current?.contains(event.target)
      )
        setOpen(false);
    };
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, []);

  function viewAll() {
    const term = value.trim();
    if (!term) return;
    setOpen(false);
    router.push(`/search?q=${encodeURIComponent(term)}`);
  }

  function selectProduct(slug: string) {
    setOpen(false);
    router.push(`/products/${encodeURIComponent(slug)}`);
  }

  function submit(event: FormEvent) {
    event.preventDefault();
    if (highlighted >= 0 && highlighted < products.length) {
      selectProduct(products[highlighted].slug);
      return;
    }
    viewAll();
  }

  function onKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === "Escape") {
      setOpen(false);
      setHighlighted(-1);
      return;
    }
    if (event.key !== "ArrowDown" && event.key !== "ArrowUp") return;
    event.preventDefault();
    setOpen(true);
    const itemCount = products.length + 1;
    setHighlighted((current) =>
      event.key === "ArrowDown"
        ? (current + 1) % itemCount
        : (current - 1 + itemCount) % itemCount,
    );
  }

  return (
    <div ref={rootRef} className="relative w-full">
      <form role="search" className="w-full" onSubmit={submit}>
        <label htmlFor={inputId} className="sr-only">
          Search products
        </label>
        <div className="group relative">
          <button
            type="submit"
            aria-label="Search"
            className="text-muted-foreground group-focus-within:text-primary center absolute top-1/2 left-1 z-10 size-10 -translate-y-1/2 rounded-full transition-colors"
          >
            <SearchIcon aria-hidden="true" className="size-4" />
          </button>
          <input
            id={inputId}
            type="search"
            autoComplete="off"
            placeholder="Search gifts..."
            value={value}
            onChange={(event) => {
              setValue(event.target.value);
              setHighlighted(-1);
              setOpen(Boolean(event.target.value.trim()));
            }}
            onFocus={() => setOpen(Boolean(value.trim()))}
            onKeyDown={onKeyDown}
            aria-autocomplete="list"
            role="combobox"
            aria-controls={visible ? listboxId : undefined}
            aria-expanded={visible}
            aria-activedescendant={
              highlighted >= 0 ? `${listboxId}-${highlighted}` : undefined
            }
            className="border-border/80 bg-muted/70 text-small text-foreground placeholder:text-muted-foreground hover:bg-muted focus:border-ring/50 focus:bg-surface focus:ring-ring/15 h-11 w-full rounded-full border pr-4 pl-10 transition-[background-color,border-color,box-shadow] outline-none focus:ring-2"
          />
        </div>
      </form>

      {visible ? (
        <div className="border-border bg-surface shadow-soft absolute top-[calc(100%+0.5rem)] right-0 left-0 z-50 overflow-hidden rounded-2xl border">
          <div id={listboxId} role="listbox" aria-label="Product suggestions">
            {query.isLoading || debouncedQuery !== value.trim() ? (
              <div className="space-y-1 p-2" aria-label="Loading suggestions">
                {Array.from({ length: 3 }, (_, index) => (
                  <div
                    key={index}
                    className="flex animate-pulse items-center gap-3 rounded-xl p-2"
                  >
                    <div className="bg-muted size-14 shrink-0 rounded-lg" />
                    <div className="flex-1 space-y-2">
                      <div className="bg-muted h-3 w-3/4 rounded" />
                      <div className="bg-muted h-3 w-20 rounded" />
                    </div>
                  </div>
                ))}
              </div>
            ) : query.isError ? (
              <div className="p-5 text-center">
                <p className="text-muted-foreground text-sm">
                  Search couldn’t be loaded.
                </p>
                <button
                  type="button"
                  onClick={() => query.refetch()}
                  className="text-primary mt-2 min-h-11 text-sm font-semibold"
                >
                  Retry
                </button>
              </div>
            ) : products.length ? (
              products.map((product, index) => {
                const image = sortProductImages(product.images)[0];
                const price = getProductPrice(
                  product,
                  getSelectableVariants(product.variants)[0],
                );
                return (
                  <button
                    key={product._id}
                    id={`${listboxId}-${index}`}
                    type="button"
                    role="option"
                    aria-selected={highlighted === index}
                    onMouseEnter={() => setHighlighted(index)}
                    onClick={() => selectProduct(product.slug)}
                    className="hover:bg-muted aria-selected:bg-muted flex w-full items-center gap-3 p-3 text-left transition-colors"
                  >
                    <span className="bg-muted relative size-14 shrink-0 overflow-hidden rounded-lg">
                      {image ? (
                        <Image
                          src={image.url}
                          alt=""
                          fill
                          sizes="56px"
                          className="object-cover"
                        />
                      ) : null}
                    </span>
                    <span className="min-w-0">
                      <span className="line-clamp-1 text-sm font-medium">
                        {product.name}
                      </span>
                      <span className="text-muted-foreground mt-1 block text-sm">
                        {currency.format(price)}
                      </span>
                    </span>
                  </button>
                );
              })
            ) : (
              <p className="text-muted-foreground px-4 py-6 text-center text-sm">
                No products found
              </p>
            )}
            {!query.isLoading && !query.isError ? (
              <button
                id={`${listboxId}-${products.length}`}
                type="button"
                role="option"
                aria-selected={highlighted === products.length}
                onMouseEnter={() => setHighlighted(products.length)}
                onClick={viewAll}
                className="border-border text-primary hover:bg-muted aria-selected:bg-muted min-h-12 w-full border-t px-4 text-sm font-semibold transition-colors"
              >
                View all results
              </button>
            ) : null}
          </div>
        </div>
      ) : null}
    </div>
  );
}

function UrlSyncedSearch() {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const initialValue =
    pathname === "/search" ? (searchParams.get("q") ?? "") : "";
  return (
    <SearchInput
      key={`${pathname}:${initialValue}`}
      initialValue={initialValue}
    />
  );
}

export function Search(props: { compact?: boolean } = {}) {
  void props.compact;
  return (
    <Suspense fallback={<SearchSkeleton />}>
      <UrlSyncedSearch />
    </Suspense>
  );
}
