"use client";

import Link from "next/link";
import {
  ChevronDown,
  ChevronRight,
  Heart,
  Package,
  UserRound,
  X,
} from "lucide-react";
import { useEffect, useRef } from "react";
import { accountNavigationItems, navigationItems } from "@/config/navigation";
import { useAuthStatus } from "@/features/auth/store/auth-hooks";
import { BrandLogo } from "../BrandLogo";
import { Search } from "../Search/Search";

type MobileMenuProps = { open: boolean; onClose: () => void };

export function MobileMenu({ open, onClose }: MobileMenuProps) {
  const panelRef = useRef<HTMLDivElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const isAuthenticated = useAuthStatus() === "authenticated";

  useEffect(() => {
    if (!open) return;
    const previousOverflow = document.body.style.overflow;
    const previousFocus = document.activeElement as HTMLElement | null;
    document.body.style.overflow = "hidden";
    closeRef.current?.focus();
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
      if (event.key !== "Tab" || !panelRef.current) return;
      const focusable = panelRef.current.querySelectorAll<HTMLElement>(
        "a[href], button:not([disabled]), input:not([disabled])",
      );
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last?.focus();
      }
      if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first?.focus();
      }
    };
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      document.removeEventListener("keydown", onKeyDown);
      previousFocus?.focus();
    };
  }, [open, onClose]);

  return (
    <div
      className={`fixed inset-0 z-[70] lg:hidden ${open ? "visible" : "invisible delay-300"}`}
      aria-hidden={!open}
    >
      <button
        type="button"
        aria-label="Close menu"
        tabIndex={open ? 0 : -1}
        onClick={onClose}
        className={`bg-foreground/20 absolute inset-0 backdrop-blur-[2px] transition-opacity duration-300 ${open ? "opacity-100" : "opacity-0"}`}
      />
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-label="Mobile navigation"
        className={`bg-surface absolute inset-y-0 left-0 flex w-[min(calc(100vw-1rem),25rem)] flex-col rounded-r-2xl shadow-[0_0_50px_rgb(45_30_23/0.16)] transition-transform duration-300 ease-[cubic-bezier(.22,1,.36,1)] ${open ? "translate-x-0" : "-translate-x-[102%]"}`}
      >
        <div className="flex h-18 items-center justify-between px-5">
          <BrandLogo />
          <button
            ref={closeRef}
            type="button"
            onClick={onClose}
            className="center hover:bg-muted size-11 rounded-full"
            aria-label="Close navigation"
          >
            <X aria-hidden="true" className="size-5" />
          </button>
        </div>
        <div className="px-5 pb-5">
          <Search compact />
        </div>
        <nav
          aria-label="Mobile navigation"
          className="flex-1 overflow-y-auto overscroll-contain px-5 py-2"
        >
          <p className="text-caption text-muted-foreground mb-2 px-1 font-medium tracking-[0.16em] uppercase">
            Explore
          </p>
          <ul className="space-y-0.5">
            {navigationItems.map((item) => (
              <li key={item.href}>
                {item.groups?.length ? (
                  <details className="group/menu">
                    <summary className="hover:bg-muted flex min-h-12 cursor-pointer list-none items-center justify-between rounded-lg px-3 text-[0.9375rem] font-medium marker:content-none [&::-webkit-details-marker]:hidden">
                      {item.label}
                      <ChevronDown
                        aria-hidden
                        className="text-muted-foreground size-4 transition-transform duration-200 group-open/menu:rotate-180"
                      />
                    </summary>
                    <div className="border-border/70 mb-3 ml-3 border-l pl-3">
                      <Link
                        href={item.href}
                        onClick={onClose}
                        className="text-small text-primary flex min-h-11 items-center px-3 font-medium"
                      >
                        View all {item.label}
                      </Link>
                      {item.groups.map((group) => (
                        <div key={group.title} className="pb-2">
                          <p className="text-caption text-muted-foreground px-3 pt-2 pb-1 tracking-wider uppercase">
                            {group.title}
                          </p>
                          <ul>
                            {group.links.map((link) => (
                              <li key={link.href}>
                                <Link
                                  href={link.href}
                                  onClick={onClose}
                                  className="text-small text-muted-foreground hover:text-foreground flex min-h-11 items-center rounded-md px-3"
                                >
                                  {link.label}
                                </Link>
                              </li>
                            ))}
                          </ul>
                        </div>
                      ))}
                    </div>
                  </details>
                ) : (
                  <Link
                    href={item.href}
                    onClick={onClose}
                    className="hover:bg-muted hover:text-primary flex min-h-12 items-center justify-between rounded-lg px-3 text-[0.9375rem] font-medium"
                  >
                    {item.label}
                    <ChevronRight
                      aria-hidden="true"
                      className="text-muted-foreground size-4"
                    />
                  </Link>
                )}
              </li>
            ))}
          </ul>

          <div className="border-border mt-6 border-t pt-5">
            <p className="text-caption text-muted-foreground mb-2 px-1 font-medium tracking-[0.16em] uppercase">
              Your space
            </p>
            <ul>
              {accountNavigationItems.map((item, index) => {
                const Icon = [UserRound, Package, Heart][index];
                const href =
                  index === 0 && !isAuthenticated ? "/auth" : item.href;
                return (
                  <li key={item.href}>
                    <Link
                      href={href}
                      onClick={onClose}
                      className="text-small hover:bg-muted flex min-h-12 items-center gap-3 rounded-lg px-3 font-medium"
                    >
                      <Icon
                        aria-hidden
                        className="text-muted-foreground size-4.5"
                        strokeWidth={1.6}
                      />
                      {item.label}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>
        </nav>
        <div className="border-border border-t p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))]">
          <Link
            href={isAuthenticated ? "/profile" : "/auth"}
            onClick={onClose}
            className="button-base bg-foreground text-background hover:bg-foreground/90 w-full"
          >
            {isAuthenticated ? "Open my account" : "Log in or create account"}
          </Link>
          {/* Future authenticated action: logout. */}
        </div>
      </div>
    </div>
  );
}
