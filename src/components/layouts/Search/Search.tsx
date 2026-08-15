"use client";

import { SearchIcon } from "lucide-react";
import { useId } from "react";

type SearchProps = { compact?: boolean; onFocus?: () => void };

export function Search({ onFocus }: SearchProps) {
  const inputId = useId();
  return (
    <form
      role="search"
      className="w-full"
      onSubmit={(event) => event.preventDefault()}
    >
      <label htmlFor={inputId} className="sr-only">
        Search products
      </label>
      <div className="group relative">
        <SearchIcon
          aria-hidden="true"
          className="text-muted-foreground group-focus-within:text-primary pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 transition-colors"
        />
        <input
          id={inputId}
          type="search"
          autoComplete="off"
          placeholder="Search gifts..."
          onFocus={onFocus}
          className="border-border/80 bg-muted/70 text-small text-foreground placeholder:text-muted-foreground hover:bg-muted focus:border-ring/50 focus:bg-surface focus:ring-ring/15 h-11 w-full rounded-full border pr-4 pl-10 transition-[background-color,border-color,box-shadow] outline-none focus:ring-2"
        />
      </div>
      {/* Future search overlay: suggestions, recent searches, and trending products. */}
    </form>
  );
}
