"use client";

import dynamic from "next/dynamic";
import { useSyncExternalStore } from "react";
import type { AnnouncementBarProps } from "../AnnouncementBar/AnnouncementBar";

const DesktopHeader = dynamic(() =>
  import("./DesktopHeader").then((module) => module.DesktopHeader),
);
const MobileHeader = dynamic(() =>
  import("./MobileHeader").then((module) => module.MobileHeader),
);

export type HeaderProps = { announcement?: AnnouncementBarProps };

const desktopQuery = "(min-width: 64rem)";

function subscribeToDesktopQuery(onChange: () => void) {
  const mediaQuery = window.matchMedia(desktopQuery);
  mediaQuery.addEventListener("change", onChange);
  return () => mediaQuery.removeEventListener("change", onChange);
}

function getDesktopSnapshot() {
  return window.matchMedia(desktopQuery).matches;
}

function getServerSnapshot() {
  return false;
}

export function Header(props: HeaderProps) {
  const isDesktop = useSyncExternalStore(
    subscribeToDesktopQuery,
    getDesktopSnapshot,
    getServerSnapshot,
  );

  return isDesktop ? <DesktopHeader {...props} /> : <MobileHeader {...props} />;
}
