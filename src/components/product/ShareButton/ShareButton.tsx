"use client";

import { Share2 } from "lucide-react";
import { useRef, useState } from "react";
import toast from "react-hot-toast";
import type { Product } from "@/types";

// Older browsers and clipboard permission failures still have a copy fallback.
function copyWithSelection(url: string) {
  const previousFocus = document.activeElement;
  const selection = window.getSelection();
  const ranges = selection
    ? Array.from({ length: selection.rangeCount }, (_, index) =>
        selection.getRangeAt(index).cloneRange(),
      )
    : [];
  const input = document.createElement("textarea");
  input.value = url;
  input.readOnly = true;
  input.setAttribute("aria-label", "Product link");
  input.style.cssText =
    "position:fixed;top:0;left:0;opacity:0;font-size:16px;pointer-events:none";
  document.body.appendChild(input);
  try {
    input.focus({ preventScroll: true });
    input.select();
    input.setSelectionRange(0, url.length);
    return document.execCommand("copy");
  } finally {
    input.remove();
    if (previousFocus instanceof HTMLElement)
      previousFocus.focus({ preventScroll: true });
    if (selection) {
      selection.removeAllRanges();
      ranges.forEach((range) => selection.addRange(range));
    }
  }
}

export function ShareButton({
  name,
  shortDescription,
}: Pick<Product, "name" | "shortDescription">) {
  const pending = useRef(false);
  const [sharing, setSharing] = useState(false);

  const share = async () => {
    if (pending.current) return;
    pending.current = true;
    setSharing(true);
    const url = window.location.href;
    try {
      if (typeof navigator.share === "function") {
        try {
          await navigator.share({ title: name, text: shortDescription, url });
          return;
        } catch (error) {
          if (error instanceof Error && error.name === "AbortError") return;
          // If native sharing fails, offer the same clipboard fallback.
        }
      }
      let copied = false;
      try {
        if (navigator.clipboard?.writeText) {
          await navigator.clipboard.writeText(url);
          copied = true;
        }
      } catch {
        // Try selection-based copying when clipboard access is denied.
      }
      if (!copied) copied = copyWithSelection(url);
      if (!copied) throw new Error("Copy unavailable");
      toast.success("Link copied to clipboard.", { id: "product-share" });
    } catch {
      toast.error(
        "Unable to copy the link. Please copy it from your address bar.",
        { id: "product-share" },
      );
    } finally {
      pending.current = false;
      setSharing(false);
    }
  };

  return (
    <button
      type="button"
      onClick={share}
      disabled={sharing}
      aria-label={`Share ${name}`}
      aria-busy={sharing}
      className="center border-border hover:text-primary size-14 rounded-full border transition-[color,transform] active:scale-95 disabled:opacity-50"
    >
      <Share2 aria-hidden className="size-5" />
    </button>
  );
}
