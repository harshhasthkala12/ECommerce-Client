"use client";

import Image from "next/image";
import { useEffect, useState } from "react";

/** Each preview owns its object URL; serialized image data stays in the cart. */
export function CustomizationImage({
  source,
  alt,
}: {
  source: string | File;
  alt: string;
}) {
  const [preview, setPreview] = useState<{
    source: string | File;
    url: string;
  } | null>(null);

  useEffect(() => {
    if (typeof source === "string" && !source.startsWith("data:")) return;
    let active = true;
    let url: string | undefined;
    const blobPromise =
      typeof source === "string"
        ? fetch(source).then((response) => response.blob())
        : Promise.resolve(source);
    void blobPromise
      .then((blob) => {
        if (!active) return;
        url = URL.createObjectURL(blob);
        setPreview({ source, url });
      })
      .catch(() => {
        /* The original data URL remains a usable fallback. */
      });
    return () => {
      active = false;
      if (url) URL.revokeObjectURL(url);
    };
  }, [source]);

  return (
    <Image
      src={
        preview?.source === source
          ? preview.url
          : typeof source === "string"
            ? source
            : "/images/utils/no-image.jpg"
      }
      alt={alt}
      fill
      sizes="96px"
      unoptimized
      className="object-cover"
    />
  );
}
