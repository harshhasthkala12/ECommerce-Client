"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { FirebaseError } from "firebase/app";
import { RecaptchaVerifier, type ConfirmationResult } from "firebase/auth";
import {
  CircleCheck,
  LoaderCircle,
  LockKeyhole,
  Smartphone,
} from "lucide-react";
import { getFirebaseAuth } from "@/lib/firebase/auth";
import { useAuth } from "./AuthProvider";
import { authReturnTo } from "@/features/wishlist/wishlist-login";

const PHONE_PATTERN = /^[6-9]\d{9}$/;
const OTP_PATTERN = /^\d{6}$/;

function normalizeIndianPhone(value: string): string | null {
  const digits = value.replace(/\D/g, "");
  const nationalNumber =
    digits.length === 12 && digits.startsWith("91") ? digits.slice(2) : digits;
  return PHONE_PATTERN.test(nationalNumber) ? `+91${nationalNumber}` : null;
}

function getAuthErrorMessage(error: unknown): string {
  if (!(error instanceof FirebaseError)) {
    return "A network error occurred. Please check your connection and try again.";
  }

  if (
    process.env.NODE_ENV === "development" &&
    (error.code === "auth/invalid-app-credential" ||
      error.message.includes("INVALID_APP_CREDENTIAL"))
  ) {
    return "INVALID_APP_CREDENTIAL";
  }

  switch (error.code) {
    case "auth/invalid-phone-number":
      return "Enter a valid 10-digit Indian phone number.";
    case "auth/invalid-verification-code":
      return "The OTP is incorrect. Please check the code and try again.";
    case "auth/code-expired":
    case "auth/session-expired":
      return "This OTP has expired. Please start again to request a new code.";
    case "auth/too-many-requests":
      return "Too many attempts were made. Please wait before trying again.";
    case "auth/quota-exceeded":
      return "OTP requests are temporarily unavailable. Please try again later.";
    case "auth/network-request-failed":
      return "A network error occurred. Please check your connection and try again.";
    case "auth/captcha-check-failed":
    case "auth/missing-app-credential":
      return "The security check failed. Please try again.";
    case "auth/invalid-app-credential":
      return "Authentication could not be completed. Please try again.";
    default:
      return "Authentication could not be completed. Please try again.";
  }
}

function logFirebaseError(error: unknown): void {
  if (process.env.NODE_ENV !== "development") return;

  if (error instanceof FirebaseError) {
    console.error("Firebase Authentication error", {
      code: error.code,
      message: error.message,
      error,
    });
    return;
  }

  console.error("Authentication error", error);
}

function resetRecaptcha(widgetId: number | null): void {
  if (widgetId === null || typeof window === "undefined") return;
  const recaptchaWindow = window as typeof window & {
    grecaptcha?: { reset: (id: number) => void };
  };
  recaptchaWindow.grecaptcha?.reset(widgetId);
}

export function AuthForm() {
  const router = useRouter();
  const { isAuthenticated, loading: authLoading, login, verifyOtp } = useAuth();
  const [fullName, setFullName] = useState("");
  const [phone, setPhone] = useState("");
  const [otp, setOtp] = useState("");
  const [sentPhone, setSentPhone] = useState("");
  const [confirmation, setConfirmation] = useState<ConfirmationResult | null>(
    null,
  );
  const [submitting, setSubmitting] = useState(false);
  const [verified, setVerified] = useState(false);
  const [error, setError] = useState("");
  const [recaptchaReady, setRecaptchaReady] = useState(false);
  const otpRef = useRef<HTMLInputElement>(null);
  const verifierRef = useRef<RecaptchaVerifier | null>(null);
  const recaptchaWidgetIdRef = useRef<number | null>(null);

  useEffect(() => {
    if (!authLoading && isAuthenticated) router.replace(authReturnTo());
  }, [authLoading, isAuthenticated, router]);

  useEffect(() => {
    if (confirmation) otpRef.current?.focus();
  }, [confirmation]);

  useEffect(() => {
    let active = true;

    verifierRef.current?.clear();
    verifierRef.current = null;
    recaptchaWidgetIdRef.current = null;

    const verifier = new RecaptchaVerifier(
      getFirebaseAuth(),
      "recaptcha-container",
      { size: "invisible" },
    );
    verifierRef.current = verifier;

    void verifier
      .render()
      .then((widgetId) => {
        if (!active || verifierRef.current !== verifier) return;
        recaptchaWidgetIdRef.current = widgetId;
        setRecaptchaReady(true);
      })
      .catch((renderError: unknown) => {
        logFirebaseError(renderError);
        if (!active || verifierRef.current !== verifier) return;
        verifier.clear();
        verifierRef.current = null;
        setError(getAuthErrorMessage(renderError));
      });

    return () => {
      active = false;
      if (verifierRef.current === verifier) {
        verifier.clear();
        verifierRef.current = null;
        recaptchaWidgetIdRef.current = null;
      }
    };
  }, []);

  const handleSendOtp = async () => {
    const trimmedName = fullName.trim();
    const normalizedPhone = normalizeIndianPhone(phone);
    if (trimmedName.length < 2) {
      setError("Enter your full name.");
      return;
    }
    if (!normalizedPhone) {
      setError("Enter a valid 10-digit Indian phone number.");
      return;
    }

    setError("");
    setSubmitting(true);
    try {
      const verifier = verifierRef.current;
      if (!verifier || !recaptchaReady) {
        throw new Error("The security check is not ready.");
      }
      console.log({
  authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN,
  projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
});
      await verifier.verify();
      const result = await login(trimmedName, normalizedPhone, verifier);
      setFullName(trimmedName);
      setPhone(normalizedPhone.slice(3));
      setSentPhone(normalizedPhone);
      setConfirmation(result);
    } catch (sendError) {
      logFirebaseError(sendError);
      resetRecaptcha(recaptchaWidgetIdRef.current);
      setError(getAuthErrorMessage(sendError));
    } finally {
      setSubmitting(false);
    }
  };

  const handleVerifyOtp = async () => {
    if (!confirmation) return;
    if (!OTP_PATTERN.test(otp)) {
      setError("Enter the 6-digit OTP sent to your phone.");
      return;
    }

    setError("");
    setSubmitting(true);
    try {
      await verifyOtp(confirmation, otp, fullName, sentPhone);
      setVerified(true);
      setSubmitting(false);
      await new Promise((resolve) => window.setTimeout(resolve, 400));
      router.replace(authReturnTo());
    } catch (verifyError) {
      logFirebaseError(verifyError);
      setError(getAuthErrorMessage(verifyError));
      setSubmitting(false);
    }
  };

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    void (confirmation ? handleVerifyOtp() : handleSendOtp());
  };

  const otpSent = confirmation !== null;

  return (
    <form onSubmit={handleSubmit} className="mt-9 space-y-5" noValidate>
      <div>
        <label htmlFor="full-name" className="text-small font-semibold">
          Full Name
        </label>
        <input
          id="full-name"
          name="fullName"
          type="text"
          autoComplete="name"
          value={fullName}
          onChange={(event) => setFullName(event.target.value)}
          disabled={otpSent}
          required
          className="input-base mt-2 disabled:opacity-70"
          placeholder="Your full name"
        />
      </div>

      <div>
        <label htmlFor="phone-number" className="text-small font-semibold">
          Phone Number
        </label>
        <div className="relative mt-2">
          <span className="text-muted-foreground border-border pointer-events-none absolute inset-y-0 left-3 flex items-center border-r pr-3 text-sm">
            +91
          </span>
          <input
            id="phone-number"
            name="phoneNumber"
            type="tel"
            inputMode="numeric"
            autoComplete="tel-national"
            value={phone}
            onChange={(event) =>
              setPhone(event.target.value.replace(/\D/g, "").slice(0, 10))
            }
            disabled={otpSent}
            required
            className="input-base pl-16 disabled:opacity-70"
            placeholder="9876543210"
            aria-describedby="phone-note"
          />
        </div>
        <p id="phone-note" className="text-muted-foreground mt-2 text-xs">
          We will send a one-time verification code by SMS.
        </p>
      </div>

      {otpSent ? (
        <div className="animate-fade-up space-y-5">
          <div
            className="border-success/25 bg-success/5 text-success rounded-lg border px-4 py-3 text-sm"
            role="status"
          >
            OTP sent to {sentPhone}
          </div>
          <div>
            <label htmlFor="otp" className="text-small font-semibold">
              One-Time Password
            </label>
            <div className="relative mt-2">
              <LockKeyhole
                aria-hidden
                className="text-muted-foreground absolute top-1/2 left-3 size-4 -translate-y-1/2"
              />
              <input
                ref={otpRef}
                id="otp"
                name="otp"
                type="text"
                inputMode="numeric"
                autoComplete="one-time-code"
                value={otp}
                onChange={(event) =>
                  setOtp(event.target.value.replace(/\D/g, "").slice(0, 6))
                }
                required
                maxLength={6}
                className="input-base pl-10 font-mono tracking-[0.35em]"
                placeholder="000000"
              />
            </div>
          </div>
        </div>
      ) : null}

      {error ? (
        <p
          className="border-danger/25 bg-danger/5 text-danger rounded-lg border px-4 py-3 text-sm"
          role="alert"
        >
          {error}
        </p>
      ) : null}

      <button
        type="submit"
        disabled={submitting || authLoading || verified || !recaptchaReady}
        className="button-base bg-primary text-primary-foreground hover:bg-primary-hover min-h-12 w-full rounded-full"
      >
        {verified ? (
          <CircleCheck aria-hidden className="size-4" />
        ) : submitting ? (
          <LoaderCircle aria-hidden className="size-4 animate-spin" />
        ) : (
          <Smartphone aria-hidden className="size-4" />
        )}
        {verified
          ? "Verified"
          : submitting
            ? otpSent
              ? "Verifying OTP"
              : "Sending OTP"
            : otpSent
              ? "Verify OTP"
              : "Login"}
      </button>
      <div id="recaptcha-container" />
    </form>
  );
}
