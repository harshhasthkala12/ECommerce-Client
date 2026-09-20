"use client";

import Link from "next/link";
import {
  ChevronLeft,
  ChevronRight,
  Heart,
  Package,
  UserRound,
  X,
} from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  accountNavigationItems,
  type NavigationItem,
} from "@/config/navigation";
import { useAuthStatus } from "@/features/auth/store/auth-hooks";
import { useWishlistProductIds } from "@/features/wishlist/store/wishlist-hooks";
import { BrandLogo } from "../BrandLogo";
import { Search } from "../Search/Search";
import { useCategoryNavigation } from "@/hooks/category";

type MobileMenuProps = { open: boolean; onClose: () => void };

export function MobileMenu({ open, onClose }: MobileMenuProps) {
  const navigationItems = useCategoryNavigation();
  const panelRef = useRef<HTMLDivElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const backRef = useRef<HTMLButtonElement>(null);
  const submenuTriggerRef = useRef<HTMLButtonElement | null>(null);
  const submenuOpenRef = useRef(false);
  const [selectedItem, setSelectedItem] = useState<NavigationItem | null>(null);
  const [submenuOpen, setSubmenuOpen] = useState(false);
  const isAuthenticated = useAuthStatus() === "authenticated";
  const wishlistCount = useWishlistProductIds().length;

  const closeSubmenu = useCallback(() => {
    submenuOpenRef.current = false;
    setSubmenuOpen(false);
    window.requestAnimationFrame(() => submenuTriggerRef.current?.focus());
  }, []);

  const closeMenu = useCallback(() => {
    submenuOpenRef.current = false;
    setSubmenuOpen(false);
    onClose();
  }, [onClose]);

  const openSubmenu = (item: NavigationItem, trigger: HTMLButtonElement) => {
    submenuTriggerRef.current = trigger;
    submenuOpenRef.current = true;
    setSelectedItem(item);
    setSubmenuOpen(true);
    window.requestAnimationFrame(() => backRef.current?.focus());
  };

  useEffect(() => {
    if (!open) return;
    const previousOverflow = document.body.style.overflow;
    const previousFocus = document.activeElement as HTMLElement | null;
    document.body.style.overflow = "hidden";
    closeRef.current?.focus();
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        if (submenuOpenRef.current) {
          closeSubmenu();
        } else {
          closeMenu();
        }
      }
      if (event.key !== "Tab" || !panelRef.current) return;
      const focusable = Array.from(
        panelRef.current.querySelectorAll<HTMLElement>(
          "a[href], button:not([disabled]), input:not([disabled])",
        ),
      ).filter((element) => !element.closest("[inert]"));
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
  }, [closeMenu, closeSubmenu, open]);

  return (
    <div
      className={`fixed inset-0 z-[70] lg:hidden ${open ? "visible" : "invisible delay-300"}`}
      aria-hidden={!open}
    >
      <button
        type="button"
        aria-label="Close menu"
        tabIndex={open ? 0 : -1}
        onClick={closeMenu}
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
            onClick={closeMenu}
            className="center hover:bg-muted size-11 rounded-full"
            aria-label="Close navigation"
          >
            <X aria-hidden="true" className="size-5" />
          </button>
        </div>
        <div className="px-5 pb-5">
          <Search compact />
        </div>
        <div className="relative flex-1 overflow-hidden">
          <nav
            aria-label="Mobile navigation"
            aria-hidden={submenuOpen}
            inert={submenuOpen}
            className={`absolute inset-0 transform-gpu overflow-y-auto overscroll-contain px-5 py-2 transition-[transform,opacity] duration-300 ease-[cubic-bezier(.22,1,.36,1)] ${
              submenuOpen
                ? "pointer-events-none -translate-x-full opacity-0"
                : "translate-x-0 opacity-100"
            }`}
          >
            <p className="text-caption text-muted-foreground mb-2 px-1 font-medium tracking-[0.16em] uppercase">
              Explore
            </p>
            <ul className="space-y-0.5">
              {navigationItems.map((item) => (
                <li key={item.href}>
                  {item.groups?.length ? (
                    <button
                      type="button"
                      aria-expanded={
                        submenuOpen && selectedItem?.href === item.href
                      }
                      aria-controls="mobile-submenu"
                      onClick={(event) =>
                        openSubmenu(item, event.currentTarget)
                      }
                      className="hover:bg-muted flex min-h-12 w-full items-center justify-between rounded-lg px-3 text-left text-[0.9375rem] font-medium transition-colors"
                    >
                      {item.label}
                      <ChevronRight
                        aria-hidden="true"
                        className="text-muted-foreground size-4"
                      />
                    </button>
                  ) : (
                    <Link
                      href={item.href}
                      onClick={closeMenu}
                      className="hover:bg-muted hover:text-primary flex min-h-12 items-center rounded-lg px-3 text-[0.9375rem] font-medium transition-colors"
                    >
                      {item.label}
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
                        onClick={closeMenu}
                        aria-label={
                          item.href === "/wishlist" && wishlistCount
                            ? `Wishlist (${wishlistCount} saved items)`
                            : undefined
                        }
                        className="text-small hover:bg-muted flex min-h-12 items-center gap-3 rounded-lg px-3 font-medium"
                      >
                        <Icon
                          aria-hidden
                          className={`size-4.5 ${item.href === "/wishlist" && wishlistCount ? "text-primary fill-current" : "text-muted-foreground"}`}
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

          <nav
            id="mobile-submenu"
            aria-label={
              selectedItem ? `${selectedItem.label} navigation` : "Submenu"
            }
            aria-hidden={!submenuOpen}
            inert={!submenuOpen}
            className={`absolute inset-0 transform-gpu overflow-y-auto overscroll-contain px-5 py-2 transition-[transform,opacity] duration-300 ease-[cubic-bezier(.22,1,.36,1)] ${
              submenuOpen
                ? "translate-x-0 opacity-100"
                : "pointer-events-none translate-x-full opacity-0"
            }`}
          >
            <button
              ref={backRef}
              type="button"
              onClick={closeSubmenu}
              className="hover:bg-muted mb-4 flex min-h-12 w-full items-center gap-2 rounded-lg px-3 text-left text-[0.9375rem] font-medium transition-colors"
            >
              <ChevronLeft
                aria-hidden="true"
                className="text-muted-foreground size-4"
              />
              Back
            </button>

            {selectedItem ? (
              <div>
                <p className="font-display px-3 pb-3 text-2xl">
                  {selectedItem.label}
                </p>
                <Link
                  href={selectedItem.href}
                  onClick={closeMenu}
                  className="text-small text-primary hover:bg-muted flex min-h-12 items-center rounded-lg px-3 font-semibold transition-colors"
                >
                  View all {selectedItem.label}
                </Link>
                {selectedItem.groups?.map((group) => (
                  <section key={group.title} className="pt-5">
                    <h3 className="text-caption text-muted-foreground px-3 pb-2 font-medium tracking-[0.16em] uppercase">
                      {group.title}
                    </h3>
                    <ul>
                      {group.links.map((link) => (
                        <li key={link.href}>
                          <Link
                            href={link.href}
                            onClick={closeMenu}
                            className="hover:bg-muted flex min-h-12 items-center rounded-lg px-3 text-[0.9375rem] font-medium transition-colors"
                          >
                            {link.label}
                          </Link>
                        </li>
                      ))}
                    </ul>
                  </section>
                ))}
              </div>
            ) : null}
          </nav>
        </div>
        <div className="border-border border-t p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))]">
          <Link
            href={isAuthenticated ? "/profile" : "/auth"}
            onClick={closeMenu}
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
