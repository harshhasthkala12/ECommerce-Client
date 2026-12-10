"use client";

import {
  CheckCircle2,
  Clock3,
  LoaderCircle,
  RotateCcw,
  XCircle,
} from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";

import { clearCart } from "@/features/cart";
import { clearCheckoutDiscount } from "@/features/checkout/checkout-discount.storage";
import { clearCheckoutDraft } from "@/features/checkout/store/checkout-slice";
import { useAppDispatch } from "@/hooks";
import { clearPendingPurchase, trackPendingPurchase } from "@/lib/analytics";
import { productCurrency as money } from "@/lib/product";
import { env } from "@/config";
import { orderAccessTokenStorage } from "@/services/order";
import { getPhonePePaymentStatus } from "@/services/payment";
import type { PaymentStatusResponse } from "@/types";
import {
  handoffPhonePePayment,
  redirectToPhonePe,
} from "@/features/checkout/phonepe-checkout";

import {
  createPhonePeRetryRecovery,
  getPaymentStatusPresentation,
  isPaymentRecoveryStale,
  resolvePaymentRecovery,
} from "../payment-status";
import {
  createPaymentStatusPoller,
  type PaymentStatusPoller,
} from "../payment-status.poller";
import {
  clearPayment,
  beginPhonePeStatusCheck,
  failPhonePeStatusCheck,
  hydratePayment,
  initiatePhonePe,
  normalizePaymentError,
  preparePhonePePayment,
  receivePhonePeStatus,
} from "../store/payment.slice";
import {
  clearPaymentRecovery,
  readPaymentRecovery,
  writePaymentRecovery,
  type PaymentRecoveryState,
} from "../store/payment-recovery.storage";

type ViewMode =
  | "loading"
  | "polling"
  | "completed"
  | "failed"
  | "expired"
  | "timeout"
  | "missing"
  | "stale"
  | "retrying";

export function PaymentStatusPage() {
  const dispatch = useAppDispatch();
  const [mode, setMode] = useState<ViewMode>("loading");
  const [status, setStatus] = useState<PaymentStatusResponse | null>(null);
  const [notice, setNotice] = useState("");
  const [orderNumber, setOrderNumber] = useState("");
  const [isOffline, setIsOffline] = useState(false);
  const [recoveryExpiresAt, setRecoveryExpiresAt] = useState<number | null>(
    null,
  );
  const [paymentAmounts, setPaymentAmounts] = useState<{
    onlineAmount: number | null;
    codAmount: number | null;
  }>({ onlineAmount: null, codAmount: null });
  const recovery = useRef<PaymentRecoveryState | null>(null);
  const poller = useRef<PaymentStatusPoller | null>(null);
  const retryInFlight = useRef(false);

  const stopPolling = useCallback(() => {
    poller.current?.stop();
    poller.current = null;
  }, []);

  const clearAbandonedRecovery = useCallback(
    (paymentRecovery: PaymentRecoveryState) => {
      clearPaymentRecovery();
      clearPendingPurchase(paymentRecovery.orderNumber);
      orderAccessTokenStorage.clear(paymentRecovery.guestToken);
      dispatch(clearPayment());
    },
    [dispatch],
  );

  const startPolling = useCallback(
    (paymentRecovery: PaymentRecoveryState) => {
      if (poller.current?.isRunning()) return false;
      stopPolling();
      setMode("loading");
      setNotice("");
      orderAccessTokenStorage.set(paymentRecovery.guestToken);

      const nextPoller = createPaymentStatusPoller({
        intervalMs: env.payment.pollIntervalMs,
        timeoutMs: env.payment.pollTimeoutMs,
        poll: async (signal) => {
          dispatch(beginPhonePeStatusCheck());
          try {
            const response = await getPhonePePaymentStatus(
              paymentRecovery.orderNumber,
              { signal },
            );
            dispatch(
              receivePhonePeStatus({
                orderNumber: paymentRecovery.orderNumber,
                response,
                polledAt: Date.now(),
              }),
            );
            return response;
          } catch (error) {
            dispatch(failPhonePeStatusCheck(normalizePaymentError(error)));
            throw error;
          }
        },
        onStatus: (response) => {
          const nextRecovery: PaymentRecoveryState = {
            ...(recovery.current ?? paymentRecovery),
            merchantOrderId: response.merchantOrderId,
            state: response.state,
            paymentStatus: response.paymentStatus,
            lastPollTime: Date.now(),
          };
          recovery.current = nextRecovery;
          setStatus(response);
          setNotice("");

          if (response.state === "COMPLETED") {
            if (response.paymentStatus !== "refunded") {
              trackPendingPurchase(paymentRecovery.orderNumber);
            } else {
              clearPendingPurchase(paymentRecovery.orderNumber);
            }
            setMode("completed");
            clearPaymentRecovery();
            dispatch(clearCart());
            dispatch(clearCheckoutDraft());
            clearCheckoutDiscount();
            dispatch(clearPayment());
            return;
          }

          if (response.state === "FAILED") {
            writePaymentRecovery(nextRecovery);
            setMode("failed");
          } else if (response.state === "EXPIRED") {
            clearAbandonedRecovery(nextRecovery);
            setMode("expired");
          } else {
            writePaymentRecovery(nextRecovery);
            setMode("polling");
          }
        },
        onError: (error) => {
          const normalized = normalizePaymentError(error);
          setMode("polling");
          setNotice(
            `${normalized.message} We'll keep checking until the verification window ends.`,
          );
        },
        onTimeout: () => {
          dispatch(
            failPhonePeStatusCheck({
              message: "Payment verification timed out.",
            }),
          );
          setMode("timeout");
          setNotice("");
        },
      });

      poller.current = nextPoller;
      return nextPoller.start(document.hidden || !navigator.onLine);
    },
    [clearAbandonedRecovery, dispatch, stopPolling],
  );

  useEffect(() => {
    let active = true;
    queueMicrotask(() => {
      if (!active) return;
      const storedRecovery = readPaymentRecovery();
      const urlOrderNumber = new URLSearchParams(window.location.search).get(
        "orderNumber",
      );
      const paymentRecovery = resolvePaymentRecovery({
        storedRecovery,
        urlOrderNumber,
        storedGuestToken: orderAccessTokenStorage.get(),
      });

      if (!paymentRecovery) {
        setMode("missing");
        return;
      }

      setOrderNumber(paymentRecovery.orderNumber);
      setPaymentAmounts({
        onlineAmount: paymentRecovery.onlineAmount,
        codAmount: paymentRecovery.codAmount,
      });
      setRecoveryExpiresAt(
        paymentRecovery.timestamp + env.payment.recoveryMaxAgeMs,
      );
      recovery.current = paymentRecovery;
      orderAccessTokenStorage.set(paymentRecovery.guestToken);
      dispatch(hydratePayment(paymentRecovery));
      if (
        isPaymentRecoveryStale(
          paymentRecovery,
          Date.now(),
          env.payment.recoveryMaxAgeMs,
        )
      ) {
        clearAbandonedRecovery(paymentRecovery);
        recovery.current = null;
        setMode("stale");
        return;
      }

      writePaymentRecovery(paymentRecovery);
      startPolling(paymentRecovery);
    });
    return () => {
      active = false;
      stopPolling();
    };
  }, [clearAbandonedRecovery, dispatch, startPolling, stopPolling]);

  useEffect(() => {
    const pause = () => poller.current?.pause();
    const resume = () => {
      if (!document.hidden && navigator.onLine) poller.current?.resume();
    };
    const onVisibilityChange = () => {
      if (document.hidden) pause();
      else resume();
    };
    const onOffline = () => {
      setIsOffline(true);
      if (poller.current?.isRunning()) {
        setNotice(
          "You're offline. Payment verification will resume after reconnecting.",
        );
        pause();
      }
    };
    const onOnline = () => {
      setIsOffline(false);
      if (poller.current?.isRunning()) {
        setNotice(
          "Connection restored. Payment verification will resume shortly.",
        );
        resume();
      }
    };

    document.addEventListener("visibilitychange", onVisibilityChange);
    window.addEventListener("offline", onOffline);
    window.addEventListener("online", onOnline);
    queueMicrotask(() => {
      if (!navigator.onLine) onOffline();
    });
    return () => {
      document.removeEventListener("visibilitychange", onVisibilityChange);
      window.removeEventListener("offline", onOffline);
      window.removeEventListener("online", onOnline);
    };
  }, []);

  const retryPayment = useCallback(async () => {
    const current = recovery.current;
    if (
      !current ||
      isOffline ||
      retryInFlight.current ||
      mode === "retrying" ||
      poller.current?.isRunning()
    )
      return;
    retryInFlight.current = true;
    if (
      isPaymentRecoveryStale(current, Date.now(), env.payment.recoveryMaxAgeMs)
    ) {
      clearAbandonedRecovery(current);
      recovery.current = null;
      setMode("stale");
      retryInFlight.current = false;
      return;
    }

    stopPolling();
    setMode("retrying");
    setNotice("");
    const retryRecovery = createPhonePeRetryRecovery(current);
    recovery.current = retryRecovery;
    setRecoveryExpiresAt(
      retryRecovery.timestamp + env.payment.recoveryMaxAgeMs,
    );
    orderAccessTokenStorage.set(retryRecovery.guestToken);
    dispatch(preparePhonePePayment(retryRecovery));
    writePaymentRecovery(retryRecovery);

    try {
      await handoffPhonePePayment(retryRecovery, {
        initiate: async (retryOrderNumber) =>
          (await dispatch(initiatePhonePe(retryOrderNumber)).unwrap()).response,
        persist: (nextRecovery) => {
          recovery.current = nextRecovery;
          writePaymentRecovery(nextRecovery);
        },
        redirect: redirectToPhonePe,
      });
    } catch (error) {
      retryInFlight.current = false;
      setNotice(
        `${normalizePaymentError(error).message} Your existing Order is safe; you can retry again.`,
      );
      setMode(current.state === "EXPIRED" ? "expired" : "failed");
    }
  }, [clearAbandonedRecovery, dispatch, isOffline, mode, stopPolling]);

  if (mode === "loading" || mode === "retrying")
    return (
      <StatusShell>
        <LoaderCircle className="text-primary mx-auto size-12 animate-spin" />
        <h1 className="font-display mt-5 text-3xl">
          {mode === "retrying"
            ? "Opening UPI payment again..."
            : "Verifying your UPI payment"}
        </h1>
        <p className="text-muted-foreground mt-3">
          {mode === "retrying"
            ? "Reusing your existing Order for a new payment attempt."
            : "Checking the latest payment status with the server."}
        </p>
        {notice ? (
          <p role="status" className="text-muted-foreground mt-3 text-sm">
            {notice}
          </p>
        ) : null}
      </StatusShell>
    );

  if (mode === "missing" || mode === "stale")
    return (
      <StatusShell>
        <Clock3 className="text-muted-foreground mx-auto size-12" />
        <h1 className="font-display mt-5 text-3xl">
          {mode === "stale"
            ? "Payment recovery expired"
            : "Payment recovery unavailable"}
        </h1>
        <p className="text-muted-foreground mt-3">
          {mode === "stale"
            ? "This saved payment session is beyond the recovery window. Reopen the Order through the existing order flow before trying again."
            : "We couldn't safely identify this payment. Return using the same browser or reopen the Order through the existing order flow."}
        </p>
        {orderNumber ? <OrderNumber value={orderNumber} /> : null}
        <ContinueShopping />
      </StatusShell>
    );

  if (mode === "timeout")
    return (
      <StatusShell>
        <Clock3 className="text-primary mx-auto size-12" />
        <h1 className="font-display mt-5 text-3xl">
          Verification is taking longer than expected
        </h1>
        <p className="text-muted-foreground mt-3">
          No final result was assumed. You can safely ask the backend to check
          again.
        </p>
        <OrderNumber value={orderNumber} />
        <button
          type="button"
          onClick={() => recovery.current && startPolling(recovery.current)}
          disabled={isOffline}
          className="button-base bg-primary text-primary-foreground mt-6 rounded-full disabled:opacity-50"
        >
          <RotateCcw className="size-4" />
          {isOffline ? "Waiting for connection" : "Check again"}
        </button>
      </StatusShell>
    );

  const presentation = status
    ? getPaymentStatusPresentation(status.state, status.paymentStatus)
    : {
        title: "Verifying your UPI payment",
        message: "Waiting for payment confirmation...",
      };
  const terminalFailure = mode === "failed" || mode === "expired";
  const partialPayment = status?.paymentStatus === "partially_paid";
  const refundedPayment = status?.paymentStatus === "refunded";
  const { onlineAmount, codAmount } = paymentAmounts;
  const hasPartialBreakdown =
    partialPayment && onlineAmount != null && codAmount != null;

  return (
    <StatusShell>
      {mode === "completed" ? (
        <CheckCircle2 className="text-success mx-auto size-14" />
      ) : terminalFailure ? (
        <XCircle className="text-danger mx-auto size-14" />
      ) : (
        <LoaderCircle className="text-primary mx-auto size-12 animate-spin" />
      )}
      <p className="text-primary mt-5 text-xs font-semibold tracking-widest uppercase">
        {partialPayment
          ? "Partial COD"
          : refundedPayment
            ? "Refunded"
            : mode === "completed"
              ? "Order confirmed"
              : "UPI payment"}
      </p>
      <h1 className="font-display mt-2 text-3xl">{presentation.title}</h1>
      <p className="text-muted-foreground mt-3">{presentation.message}</p>
      {notice ? (
        <p role="alert" className="text-danger mt-3 text-sm">
          {notice}
        </p>
      ) : null}
      <OrderNumber value={orderNumber} />
      {hasPartialBreakdown ? (
        <dl className="border-border mt-4 divide-y rounded-xl border text-left text-sm">
          <div className="flex justify-between p-3">
            <dt className="text-muted-foreground">Paid Online</dt>
            <dd className="font-semibold">{money.format(onlineAmount)}</dd>
          </div>
          <div className="flex justify-between p-3">
            <dt className="text-muted-foreground">Pay on Delivery</dt>
            <dd className="font-semibold">{money.format(codAmount)}</dd>
          </div>
        </dl>
      ) : partialPayment ? (
        <p className="text-muted-foreground mt-3 text-sm">
          The payment was confirmed, but its saved amount breakdown is
          unavailable in this browser. Reopen the Order to view the amounts.
        </p>
      ) : status ? (
        <p className="mt-2 text-sm font-semibold">
          Amount: {money.format(status.amount / 100)}
        </p>
      ) : null}
      {terminalFailure ? (
        <p className="text-muted-foreground mt-3 text-xs">
          Retry will reuse Order {orderNumber} and its saved guest access.
          <br />
          {formatRetryWindow(recoveryExpiresAt)}
        </p>
      ) : null}
      {terminalFailure ? (
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <button
            type="button"
            onClick={() => void retryPayment()}
            disabled={isOffline}
            className="button-base bg-primary text-primary-foreground rounded-full disabled:opacity-50"
          >
            {isOffline ? "Reconnect to retry" : "Retry Payment"}
          </button>
          <ContinueShopping compact />
        </div>
      ) : mode === "completed" ? (
        <ContinueShopping />
      ) : null}
    </StatusShell>
  );
}

function formatRetryWindow(expiresAt: number | null): string {
  if (!expiresAt) return "";
  const minutes = Math.max(0, Math.ceil((expiresAt - Date.now()) / 60_000));
  if (minutes === 0) return "The recovery window has ended.";
  if (minutes < 60)
    return `About ${minutes} minute${minutes === 1 ? "" : "s"} remain in the recovery window.`;
  const hours = Math.ceil(minutes / 60);
  return `About ${hours} hour${hours === 1 ? "" : "s"} remain in the recovery window.`;
}

function StatusShell({ children }: { children: React.ReactNode }) {
  return (
    <main className="bg-background center min-h-[70vh] px-4 py-16 text-center">
      <section className="border-border bg-surface w-full max-w-xl rounded-2xl border p-6 shadow-sm sm:p-10">
        {children}
      </section>
    </main>
  );
}

function OrderNumber({ value }: { value: string }) {
  return (
    <p className="border-border mt-6 rounded-xl border p-3 text-sm">
      <span className="text-muted-foreground">Order number: </span>
      <strong>{value}</strong>
    </p>
  );
}

function ContinueShopping({ compact = false }: { compact?: boolean }) {
  return (
    <Link
      href="/products"
      className={`button-base rounded-full ${
        compact
          ? "border-border border"
          : "bg-primary text-primary-foreground mt-6 w-full"
      }`}
    >
      Continue shopping
    </Link>
  );
}
