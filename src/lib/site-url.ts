export const PRODUCTION_SITE_URL = "https://harshhasthkala.com";
const LOCAL_SITE_URL = "http://localhost:3000";

function configuredSiteUrl(): URL | null {
  const configuredUrl = process.env.NEXT_PUBLIC_SITE_URL?.trim();
  if (!configuredUrl) return null;

  try {
    const url = new URL(configuredUrl);
    if (url.protocol !== "http:" && url.protocol !== "https:") return null;
    return new URL(url.origin);
  } catch {
    return null;
  }
}

export function getSiteUrl(): URL {
  const configured = configuredSiteUrl();

  // Never let a forgotten localhost or preview setting leak into production
  // canonicals, structured data, robots.txt, or sitemap entries.
  if (process.env.NODE_ENV === "production") {
    return configured?.hostname === new URL(PRODUCTION_SITE_URL).hostname
      ? configured
      : new URL(PRODUCTION_SITE_URL);
  }

  return configured ?? new URL(LOCAL_SITE_URL);
}

export function absoluteSiteUrl(path: string): string {
  const url = new URL(path, getSiteUrl());
  url.hash = "";
  return url.toString();
}
