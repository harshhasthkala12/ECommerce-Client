const productsRoot = ["products"] as const;
const categoriesRoot = ["categories"] as const;
const applicationRoot = ["application"] as const;

export const application = {
  all: () => applicationRoot,
  health: () => [...applicationRoot, "health"] as const,
};

export const products = {
  all: () => productsRoot,
  list: <TFilters extends object>(filters: TFilters) =>
    [...productsRoot, "list", filters] as const,
  detail: (slug: string) => [...productsRoot, "detail", slug] as const,
  featured: <TFilters extends object>(filters?: TFilters) =>
    [...productsRoot, "featured", ...(filters ? [filters] : [])] as const,
  newArrivals: <TFilters extends object>(filters?: TFilters) =>
    [...productsRoot, "new-arrivals", ...(filters ? [filters] : [])] as const,
  related: <TFilters extends object>(id: string, filters?: TFilters) =>
    [...productsRoot, "related", id, ...(filters ? [filters] : [])] as const,
};

export const categories = {
  all: () => categoriesRoot,
  list: <TFilters extends object>(filters: TFilters) =>
    [...categoriesRoot, "list", filters] as const,
  tree: () => [...categoriesRoot, "tree"] as const,
  detail: (slug: string) => [...categoriesRoot, "detail", slug] as const,
  children: (slug: string) => [...categoriesRoot, "children", slug] as const,
  products: <TFilters extends object>(slug: string, filters: TFilters) =>
    [...categoriesRoot, "products", slug, filters] as const,
};

export const queryKeys = { application, products, categories } as const;
