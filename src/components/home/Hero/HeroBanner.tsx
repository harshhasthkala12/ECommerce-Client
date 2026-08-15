"use client";

import { getImageProps } from "next/image";
import { useEffect, useState } from "react";
import desktop1 from "../../../../public/images/banner/banner1.webp";
import desktop2 from "../../../../public/images/banner/banner2.webp";
import desktop3 from "../../../../public/images/banner/banner3.webp";
import desktop4 from "../../../../public/images/banner/banner4.webp";
import desktop5 from "../../../../public/images/banner/banner5.webp";
import mobile1 from "../../../../public/images/banner/mobile1.webp";
import mobile2 from "../../../../public/images/banner/mobile2.webp";
import mobile3 from "../../../../public/images/banner/mobile3.webp";
import mobile4 from "../../../../public/images/banner/mobile4.webp";
import mobile5 from "../../../../public/images/banner/mobile5.webp";

const banners = [
  {
    desktop: desktop1,
    mobile: mobile1,
  },
  {
    desktop: desktop2,
    mobile: mobile2,
  },
  {
    desktop: desktop3,
    mobile: mobile3,
  },
  {
    desktop: desktop4,
    mobile: mobile4,
  },
  {
    desktop: desktop5,
    mobile: mobile5,
  },
] as const;

const ROTATION_INTERVAL_MS = 6_000;

export function HeroBanner() {
  const [active, setActive] = useState(0);

  useEffect(() => {
    const media = window.matchMedia("(prefers-reduced-motion: reduce)");
    if (media.matches) return;
    const interval = window.setInterval(
      () => setActive((current) => (current + 1) % banners.length),
      ROTATION_INTERVAL_MS,
    );
    return () => window.clearInterval(interval);
  }, []);

  const banner = banners[active];
  const common = {
    alt: "Harsh Hasthkala gifting collection",
    sizes: "(max-width: 1023px) 100vw, 58vw",
    fetchPriority: active === 0 ? ("high" as const) : ("auto" as const),
  };
  const {
    props: { srcSet: desktopSrcSet },
  } = getImageProps({ ...common, src: banner.desktop });
  const {
    props: { srcSet: mobileSrcSet, alt: mobileAlt, ...imageProps },
  } = getImageProps({ ...common, src: banner.mobile });

  return (
    <div className="relative h-full min-h-full">
      <picture key={active}>
        <source media="(min-width: 1024px)" srcSet={desktopSrcSet} />
        <source srcSet={mobileSrcSet} />
        <img
          {...imageProps}
          alt={mobileAlt}
          className="animate-fade absolute inset-0 size-full object-cover"
        />
      </picture>
      <div
        className="absolute right-5 bottom-5 flex gap-2"
        role="group"
        aria-label="Choose banner"
      >
        {banners.map((_, index) => (
          <button
            key={index}
            type="button"
            aria-label={`Show banner ${index + 1}`}
            aria-current={index === active ? "true" : undefined}
            onClick={() => setActive(index)}
            className="touch-target center rounded-full"
          >
            <span
              aria-hidden
              className={`h-1.5 rounded-full transition-[width,background-color] ${index === active ? "bg-primary w-7" : "bg-surface/70 w-1.5"}`}
            />
          </button>
        ))}
      </div>
    </div>
  );
}
