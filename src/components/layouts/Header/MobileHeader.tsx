"use client";

import { Menu } from "lucide-react";
import dynamic from "next/dynamic";
import { useCallback, useEffect, useState } from "react";
import { AnnouncementBar } from "../AnnouncementBar/AnnouncementBar";
import { BrandLogo } from "../BrandLogo";
import { CartButton } from "../CartButton/CartButton";
import { Search } from "../Search/Search";
import type { HeaderProps } from "./Header";

const MobileMenu = dynamic(() =>
  import("../MobileMenu/MobileMenu").then((module) => module.MobileMenu),
);

export function MobileHeader({ announcement }: HeaderProps) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [menuLoaded, setMenuLoaded] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const announcementEnabled = announcement?.enabled ?? true;
  const closeMenu = useCallback(() => setMenuOpen(false), []);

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

  const openMenu = () => {
    setMenuLoaded(true);
    setMenuOpen(true);
  };

  return (
    <>
      <header
        className={`pointer-events-none sticky top-0 z-50 lg:hidden ${
          announcementEnabled ? "h-[9.5rem]" : "h-[7.5rem]"
        }`}
      >
        <div
          className={`border-border/60 pointer-events-auto absolute inset-x-0 top-0 border-b backdrop-blur-xl transition-[background-color,box-shadow,border-color] duration-300 ${
            scrolled ? "bg-surface/92 shadow-soft" : "bg-surface/70 shadow-none"
          }`}
        >
          <AnnouncementBar {...announcement} hidden={scrolled} />

          <div
            className={`container-wrapper grid grid-cols-[1fr_auto_1fr] items-center transition-[height] duration-300 ${
              scrolled ? "h-14" : "h-16"
            }`}
          >
            <button
              type="button"
              onClick={openMenu}
              aria-label="Open navigation"
              aria-expanded={menuOpen}
              className="center hover:bg-muted size-11 justify-self-start rounded-full transition-colors"
            >
              <Menu aria-hidden="true" className="size-5" strokeWidth={1.6} />
            </button>
            <BrandLogo compact />
            <div className="justify-self-end">
              <CartButton />
            </div>
          </div>

          <div
            className={`container-wrapper transition-[padding] duration-300 ${
              scrolled ? "pb-2" : "pb-3"
            }`}
          >
            <Search compact />
          </div>
        </div>
      </header>
      {menuLoaded ? <MobileMenu open={menuOpen} onClose={closeMenu} /> : null}
    </>
  );
}
