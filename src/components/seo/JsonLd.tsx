import { serializeJsonLd, type JsonLdValue } from "@/lib/seo";

export function JsonLd({ data }: { data: JsonLdValue | null }) {
  if (!data) return null;

  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{ __html: serializeJsonLd(data) }}
    />
  );
}
