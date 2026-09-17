export function categoryHref(slug: string): string {
  return `/category/${encodeURIComponent(slug)}`;
}
