export function categoryHref(slug: string, level: number): string {
  const route = level === 0 ? "/categories" : "/category";
  return `${route}/${encodeURIComponent(slug)}`;
}
