"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { CartItem } from "@/types";
import { orderService } from "@/services/order";
import { ApiError } from "@/services/api";
import {
  clearCheckoutDiscount,
  discountCartSignature,
  readCheckoutDiscount,
  writeCheckoutDiscount,
  type CheckoutDiscountSession,
} from "./checkout-discount.storage";

const empty = (): CheckoutDiscountSession => ({
  sessionId: "",
  code: "",
  signature: "",
  quote: null,
});

export function useCheckoutDiscount(items: CartItem[]) {
  const lines = items.map((item) => ({
    variantSku: item.selectedVariant?.sku ?? item.variantSku ?? "",
    quantity: item.quantity,
  }));
  const signature = discountCartSignature(lines);
  const [state, setState] = useState<CheckoutDiscountSession>(empty);
  const [applying, setApplying] = useState(false);
  const [message, setMessage] = useState("");
  const attempt = useRef(0);
  const applyingLock = useRef(false);
  const invalidate = useCallback(() => {
    attempt.current++;
  }, []);

  useEffect(() => {
    const saved = readCheckoutDiscount();
    // Hydrate external browser storage after mount; the server/client first render stays identical.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (saved) setState(saved);
    return invalidate;
  }, [invalidate]);

  const quote = state.signature === signature ? state.quote : null;
  function edit(code: string) {
    attempt.current++;
    const next = { ...state, code, quote: null };
    setState(next);
    setMessage("");
    if (next.sessionId) {
      try {
        writeCheckoutDiscount(next);
      } catch (error) {
        setMessage((error as Error).message);
      }
    }
  }
  async function apply() {
    if (applyingLock.current || !state.code || !lines.length) return;
    applyingLock.current = true;
    const currentAttempt = ++attempt.current;
    setApplying(true);
    setMessage("");
    const next = {
      ...state,
      sessionId: state.sessionId || crypto.randomUUID(),
      signature,
      quote: null,
    };
    setState(next);
    try {
      if (lines.some((line) => !line.variantSku))
        throw new Error(
          "Select an available option before applying a discount.",
        );
      writeCheckoutDiscount(next);
      const response = await orderService.validateDiscount({
        discountCode: next.code,
        checkoutSessionId: next.sessionId,
        items: lines,
      });
      if (attempt.current !== currentAttempt) return;
      const applied = { ...next, quote: response };
      writeCheckoutDiscount(applied);
      setState(applied);
      setMessage("Applied successfully");
    } catch (error) {
      if (attempt.current === currentAttempt)
        setMessage(
          error instanceof ApiError
            ? error.status && error.status < 500
              ? error.message
              : "Could not validate the discount. Please retry."
            : error instanceof Error
              ? error.message
              : "Could not validate the discount. Please retry.",
        );
    } finally {
      applyingLock.current = false;
      setApplying(false);
    }
  }
  function reset() {
    attempt.current++;
    clearCheckoutDiscount();
    setState(empty());
    setMessage("");
  }
  return {
    code: state.code,
    quote,
    applying,
    apply,
    edit,
    reset,
    message:
      state.quote && !quote
        ? "Your cart changed. Apply the code again."
        : message || (quote ? "Applied successfully" : ""),
    remove: () => edit(""),
  };
}
