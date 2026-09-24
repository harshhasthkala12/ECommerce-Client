"use client";

import { useEffect, useState } from "react";
import { AnnouncementBar } from "../AnnouncementBar/AnnouncementBar";
import { BrandLogo } from "../BrandLogo";
import { CartButton } from "../CartButton/CartButton";
import { Navigation } from "../Navigation/Navigation";
import { Search } from "../Search/Search";
import { UserMenu } from "../UserMenu/UserMenu";
import { WishlistButton } from "../WishlistButton/WishlistButton";
import type { HeaderProps } from "./Header";

export function DesktopHeader({ announcement }: HeaderProps) {
  const [scrolled, setScrolled] = useState(false);
  const announcementEnabled = announcement?.enabled ?? true;

  useEffect(() => {
    let frame = 0;
    const onScroll = () => {
      if (frame) return;
      frame = window.requestAnimationFrame(() => {
        setScrolled(window.scrollY > 12);
        frame = 0;
      });
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.cancelAnimationFrame(frame);
    };
  }, []);

  return (
    <header
      className={`pointer-events-none sticky top-0 z-50 ${
        announcementEnabled ? "h-[9.5rem]" : "h-[7.5rem]"
      }`}
    >
      <div
        className={`border-border/60 pointer-events-auto absolute inset-x-0 top-0 border-b backdrop-blur-xl transition-[background-color,box-shadow,border-color] duration-300 ${
          scrolled ? "bg-surface/90 shadow-soft" : "bg-surface/65 shadow-none"
        }`}
      >
        <AnnouncementBar {...announcement} hidden={scrolled} />

        <div
          className={`container-wrapper grid grid-cols-[auto_minmax(15rem,1fr)_auto] items-center gap-4 transition-[height] duration-300 ${
            scrolled ? "h-16" : "h-19"
          }`}
        >
          <div className="flex items-center">
            <BrandLogo />
          </div>

          <div className="w-full max-w-xl justify-self-center">
            <Search />
          </div>

          <div className="flex items-center justify-end gap-0.5">
            <WishlistButton />
            <CartButton />
            <UserMenu />
          </div>
        </div>

        <div className="container-wrapper">
          <Navigation />
        </div>
      </div>
    </header>
  );
}
