"use client";

/* The ref provides a synchronous double-submit lock; it is only read in event/effect callbacks. */
/* eslint-disable react-hooks/refs */

import { zodResolver } from "@hookform/resolvers/zod";
import { Check, LoaderCircle, ShoppingBag, X } from "lucide-react";
import Link from "next/link";
import Image from "next/image";
import { useStore } from "react-redux";
import { useCallback, useEffect, useRef, useState } from "react";
import { useForm, useWatch, type FieldErrors } from "react-hook-form";
import { z } from "zod";

import {
  completeCheckout,
  getCartItemImage,
  getCartItemPrice,
  getCartItemKey,
  replaceCustomizationImage,
  selectCartItems,
  selectCartSubtotal,
} from "@/features/cart";
import { selectAuthStatus } from "@/features/auth/store/auth-slice";
import { selectActiveModal, setActiveModal } from "@/features/ui";
import { useAppDispatch, useAppSelector } from "@/hooks";
import { ApiError } from "@/services/api";
import { orderAccessTokenStorage, orderService } from "@/services/order";
import type {
  OrderAddress,
  OrderCreateRequest,
  OrderCreateResponse,
  CartItem,
} from "@/types";

import { CheckoutField } from "./CheckoutField";
import {
  CustomizationUploadError,
  prepareOrderItems,
} from "../checkout-customization";
import { clearCheckoutDraft } from "../store/checkout-slice";
import { clearOrphanedProductCustomizations } from "@/features/products";
import type { RootState } from "@/store";
import { productCurrency as money } from "@/lib/product";
import { CustomizationImage } from "@/components/product/Customization/CustomizationImage";
import { writeCartStorage } from "@/features/cart/store/cart-storage";
import {
  clearOrderSubmission,
  getOrderSubmissionKey,
  OrderSubmissionStorageError,
} from "@/services/order/order-submission.storage";

const optionalEmail = z.union([
  z.literal(""),
  z.email("Enter a valid email address"),
]);
const phone = z
  .string()
  .trim()
  .regex(
    /^\+[1-9]\d{6,14}$/,
    "Include the country code, for example +919876543210",
  );
const addressSchema = z.object({
  fullName: z.string().trim().min(1, "Full name is required").max(120),
  phone,
  email: optionalEmail,
  addressLine1: z.string().trim().min(1, "Address is required").max(200),
  addressLine2: z.string().trim().max(200),
  city: z.string().trim().min(1, "City is required").max(100),
  state: z.string().trim().min(1, "State is required").max(100),
  postalCode: z
    .string()
    .trim()
    .regex(/^[A-Za-z0-9 -]{3,12}$/, "Enter a valid postal code"),
  country: z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^[A-Z]{2}$/, "Use a 2-letter country code"),
  landmark: z.string().trim().max(200),
});
const schema = z.discriminatedUnion("billingSame", [
  z.object({
    shipping: addressSchema,
    billingSame: z.literal(true),
    // Hidden billing fields must not prevent submission when shipping is used.
    billing: z.custom<z.infer<typeof addressSchema>>(),
    paymentMethod: z.enum(["cod", "partial_cod"]),
  }),
  z.object({
    shipping: addressSchema,
    billingSame: z.literal(false),
    billing: addressSchema,
    paymentMethod: z.enum(["cod", "partial_cod"]),
  }),
]);
type CheckoutValues = z.infer<typeof schema>;
const emptyAddress = {
  fullName: "",
  phone: "",
  email: "",
  addressLine1: "",
  addressLine2: "",
  city: "",
  state: "",
  postalCode: "",
  country: "IN",
  landmark: "",
};

function cleanAddress(value: CheckoutValues["shipping"]): OrderAddress {
  return {
    fullName: value.fullName.trim(),
    phone: value.phone.trim(),
    ...(value.email.trim() ? { email: value.email.trim() } : {}),
    addressLine1: value.addressLine1.trim(),
    ...(value.addressLine2.trim()
      ? { addressLine2: value.addressLine2.trim() }
      : {}),
    city: value.city.trim(),
    state: value.state.trim(),
    postalCode: value.postalCode.trim(),
    country: value.country.trim().toUpperCase(),
    ...(value.landmark.trim() ? { landmark: value.landmark.trim() } : {}),
  };
}

function errorMessage(error: unknown): string {
  if (
    error instanceof CustomizationUploadError ||
    error instanceof OrderSubmissionStorageError
  )
    return error.message;
  if (!(error instanceof ApiError))
    return "We couldn't place your order. Please try again.";
  if (error.status === 409)
    return error.code === "IDEMPOTENCY_CONFLICT" ||
      error.message.includes("different request")
      ? "This retry no longer matches the original order. Review your details and submit again."
      : "This order could not be completed because of a conflict. Your cart is unchanged.";
  if (error.status === 429)
    return "Too many attempts. Please wait a moment and retry.";
  if (error.status === 401 || error.status === 403)
    return "Your order session could not be verified. Please retry or contact support.";
  if (error.status === 404 || error.status === 422 || error.status === 400)
    return error.message;
  if (!error.status)
    return "We couldn't reach the order service. Your details and cart are safe—please retry.";
  if (error.status >= 500)
    return "The order service is temporarily unavailable. Your cart is safe—please retry.";
  return error.message;
}

export function CheckoutModal() {
  const dispatch = useAppDispatch();
  const store = useStore<RootState>();
  const open = useAppSelector(selectActiveModal) === "checkout";
  const items = useAppSelector(selectCartItems);
  const estimatedSubtotal = useAppSelector(selectCartSubtotal);
  const authStatus = useAppSelector(selectAuthStatus);
  const [result, setResult] = useState<OrderCreateResponse | null>(null);
  const [submitError, setSubmitError] = useState("");
  const [uploadLabel, setUploadLabel] = useState("");
  const [busy, setBusy] = useState(false);
  const closeButton = useRef<HTMLButtonElement>(null);
  const dialog = useRef<HTMLDivElement>(null);
  const inFlight = useRef(false);
  const uploadSession = useRef<string | null>(null);
  const {
    register,
    handleSubmit,
    control,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<CheckoutValues>({
    resolver: zodResolver(schema),
    defaultValues: {
      shipping: emptyAddress,
      billing: emptyAddress,
      billingSame: true,
      paymentMethod: "cod",
    },
    mode: "onBlur",
  });
  const billingSame = useWatch({ control, name: "billingSame" });
  const close = useCallback(() => {
    if (inFlight.current) return;
    if (result) setResult(null);
    dispatch(setActiveModal(null));
  }, [dispatch, result]);

  useEffect(() => {
    if (!open) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    closeButton.current?.focus();
    const keydown = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !inFlight.current) close();
      if (event.key !== "Tab" || !dialog.current) return;
      const focusable = [
        ...dialog.current.querySelectorAll<HTMLElement>(
          "button:not([disabled]),a[href],input:not([disabled]),select:not([disabled])",
        ),
      ];
      if (!focusable.length) return;
      const first = focusable[0],
        last = focusable.at(-1)!;
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };
    window.addEventListener("keydown", keydown);
    return () => {
      document.body.style.overflow = previous;
      window.removeEventListener("keydown", keydown);
    };
  }, [close, open]);

  const submit = handleSubmit(
    async (values) => {
      if (inFlight.current || items.length === 0) {
        if (!items.length)
          setSubmitError(
            "Your cart is empty. Add an item before checking out.",
          );
        return;
      }
      inFlight.current = true;
      setBusy(true);
      setSubmitError("");
      try {
        const orderedItems: CartItem[] = items.map((item) => ({
          ...item,
          customization: {
            ...item.customization,
            ...(item.customization?.images
              ? { images: [...item.customization.images] }
              : {}),
          },
        }));
        uploadSession.current ??= crypto.randomUUID();
        const preparedItems = await prepareOrderItems(
          items,
          uploadSession.current,
          (key, source, url) => {
            const submitted = orderedItems.find(
              (item) => getCartItemKey(item) === key,
            );
            if (submitted?.customization?.images)
              submitted.customization.images =
                submitted.customization.images.map((image) =>
                  image === source ? url : image,
                );
            dispatch(replaceCustomizationImage({ key, source, url }));
          },
          (completed, total) =>
            setUploadLabel(
              total && completed < total
                ? `Uploading images (${completed}/${total})...`
                : "",
            ),
        );
        const shipping = cleanAddress(values.shipping);
        const payload: OrderCreateRequest = {
          customer: {
            name: shipping.fullName,
            phone: shipping.phone,
            ...(shipping.email ? { email: shipping.email } : {}),
          },
          shipping,
          ...(!values.billingSame
            ? { billing: cleanAddress(values.billing) }
            : {}),
          items: preparedItems,
          paymentMethod: values.paymentMethod,
        };
        const submissionKey = await getOrderSubmissionKey(payload);
        // Completed upload URLs must survive a retry/reload before an order is sent.
        try {
          writeCartStorage(selectCartItems(store.getState()));
        } catch (error) {
          throw new OrderSubmissionStorageError(
            error instanceof Error
              ? error.message
              : "Your bag could not be saved. Please retry.",
          );
        }
        const response = await orderService.createOrder(payload, submissionKey);
        if (response.accessToken)
          orderAccessTokenStorage.set(response.accessToken);
        dispatch(completeCheckout(orderedItems));
        clearOrphanedProductCustomizations(
          selectCartItems(store.getState()).map((item) => item.productId),
        );
        dispatch(clearCheckoutDraft());
        reset();
        setResult(response);
        clearOrderSubmission();
        uploadSession.current = null;
      } catch (error) {
        setSubmitError(errorMessage(error));
      } finally {
        inFlight.current = false;
        setBusy(false);
        setUploadLabel("");
      }
    },
    () =>
      setSubmitError(
        "Please complete the highlighted contact and address fields before placing your order.",
      ),
  );

  return (
    <div
      className={`fixed inset-0 z-[90] ${open ? "pointer-events-auto" : "pointer-events-none"}`}
      aria-hidden={!open}
      inert={!open}
    >
      <button
        aria-label="Close checkout"
        tabIndex={-1}
        onClick={() => {
          if (!inFlight.current) close();
        }}
        className={`absolute inset-0 bg-black/55 transition-opacity ${open ? "opacity-100" : "opacity-0"}`}
      />
      <div
        ref={dialog}
        role="dialog"
        aria-modal="true"
        aria-labelledby="checkout-title"
        className={`bg-surface shadow-modal absolute inset-0 flex flex-col transition duration-200 sm:inset-4 sm:mx-auto sm:max-w-6xl sm:rounded-2xl lg:inset-y-8 ${open ? "translate-y-0 opacity-100" : "translate-y-4 opacity-0"}`}
      >
        <header className="border-border flex min-h-16 shrink-0 items-center justify-between border-b px-4 sm:px-6">
          <div>
            <h2 id="checkout-title" className="font-display text-2xl">
              Checkout
            </h2>
            <p className="text-muted-foreground text-xs">
              {authStatus === "authenticated" ? "Signed in" : "Guest checkout"}
            </p>
          </div>
          <button
            ref={closeButton}
            type="button"
            onClick={close}
            disabled={isSubmitting || busy}
            aria-label="Close checkout"
            className="center hover:bg-muted size-11 rounded-full"
          >
            <X className="size-5" />
          </button>
        </header>
        {result ? (
          <Success result={result} close={close} />
        ) : items.length === 0 ? (
          <div className="center flex-1 flex-col p-8 text-center">
            <ShoppingBag className="text-muted-foreground size-10" />
            <h3 className="font-display mt-4 text-2xl">Your bag is empty</h3>
            <Link
              href="/products"
              onClick={close}
              className="button-base bg-primary text-primary-foreground mt-6 rounded-full"
            >
              Explore products
            </Link>
          </div>
        ) : (
          <form
            noValidate
            onSubmit={submit}
            className="flex min-h-0 flex-1 flex-col lg:grid lg:grid-cols-[minmax(0,1.45fr)_minmax(20rem,0.8fr)]"
          >
            <fieldset
              disabled={busy}
              className="min-h-0 min-w-0 overflow-y-auto px-4 py-5 pb-32 sm:px-6 lg:pb-8"
            >
              <Section title="Contact & delivery">
                <AddressFields
                  prefix="shipping"
                  register={register}
                  errors={errors.shipping}
                />
              </Section>
              <Section title="Billing address">
                <label className="flex min-h-11 items-center gap-3 text-sm">
                  <input
                    type="checkbox"
                    {...register("billingSame")}
                    className="accent-primary size-5"
                  />
                  Billing address same as shipping
                </label>
                {!billingSame ? (
                  <div className="mt-4">
                    <AddressFields
                      prefix="billing"
                      register={register}
                      errors={errors.billing}
                    />
                  </div>
                ) : null}
              </Section>
              <Section title="Payment method">
                <div className="grid gap-3 sm:grid-cols-2">
                  <PaymentOption
                    value="cod"
                    label="Cash on delivery"
                    register={register("paymentMethod")}
                  />
                  <PaymentOption
                    value="partial_cod"
                    label="Partial cash on delivery"
                    register={register("paymentMethod")}
                  />
                </div>
                <p className="text-muted-foreground mt-3 text-xs">
                  UPI will be available when secure payment processing is
                  enabled.
                </p>
              </Section>
              {submitError ? (
                <div
                  role="alert"
                  className="border-danger/30 bg-danger/5 text-danger mt-5 rounded-xl border p-3 text-sm"
                >
                  {submitError}
                </div>
              ) : null}
            </fieldset>
            <Summary
              items={items}
              subtotal={estimatedSubtotal}
              submitting={isSubmitting || busy}
              uploadLabel={uploadLabel}
            />
          </form>
        )}
      </div>
    </div>
  );
}

function Section({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  return (
    <section className="border-border border-b py-5 first:pt-0 last:border-0">
      <h3 className="font-display mb-4 text-xl">{title}</h3>
      {children}
    </section>
  );
}
type AddressPrefix = "shipping" | "billing";
function AddressFields({
  prefix,
  register,
  errors,
}: {
  prefix: AddressPrefix;
  register: ReturnType<typeof useForm<CheckoutValues>>["register"];
  errors?: FieldErrors<CheckoutValues["shipping"]>;
}) {
  const field = (name: keyof OrderAddress) =>
    register(`${prefix}.${name}` as const);
  const err = (name: keyof OrderAddress) => errors?.[name];
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <CheckoutField
        label="Full name"
        required
        autoComplete="name"
        registration={field("fullName")}
        error={err("fullName")}
      />
      <CheckoutField
        label="Phone"
        required
        type="tel"
        inputMode="tel"
        autoComplete="tel"
        registration={field("phone")}
        error={err("phone")}
      />
      <CheckoutField
        label="Email"
        type="email"
        autoComplete="email"
        registration={field("email")}
        error={err("email")}
      />
      <CheckoutField
        label="Address"
        required
        autoComplete="address-line1"
        registration={field("addressLine1")}
        error={err("addressLine1")}
        className="sm:col-span-2"
      />
      <CheckoutField
        label="Apartment, suite, etc."
        autoComplete="address-line2"
        registration={field("addressLine2")}
        error={err("addressLine2")}
        className="sm:col-span-2"
      />
      <CheckoutField
        label="City"
        required
        autoComplete="address-level2"
        registration={field("city")}
        error={err("city")}
      />
      <CheckoutField
        label="State"
        required
        autoComplete="address-level1"
        registration={field("state")}
        error={err("state")}
      />
      <CheckoutField
        label="Postal code"
        required
        autoComplete="postal-code"
        registration={field("postalCode")}
        error={err("postalCode")}
      />
      <CheckoutField
        label="Country code"
        required
        maxLength={2}
        autoComplete="country"
        registration={field("country")}
        error={err("country")}
      />
      <CheckoutField
        label="Landmark"
        registration={field("landmark")}
        error={err("landmark")}
        className="sm:col-span-2"
      />
    </div>
  );
}
function PaymentOption({
  value,
  label,
  register,
}: {
  value: string;
  label: string;
  register: ReturnType<typeof useForm<CheckoutValues>>["register"] extends (
    ...args: never[]
  ) => infer R
    ? R
    : never;
}) {
  return (
    <label className="border-border has-[:checked]:border-primary has-[:checked]:bg-primary/5 flex min-h-14 cursor-pointer items-center gap-3 rounded-xl border px-4 text-sm font-medium">
      <input
        type="radio"
        value={value}
        {...register}
        className="accent-primary size-5"
      />
      {label}
    </label>
  );
}
function Summary({
  items,
  subtotal,
  submitting,
  uploadLabel,
}: {
  items: ReturnType<typeof selectCartItems>;
  subtotal: number;
  submitting: boolean;
  uploadLabel: string;
}) {
  return (
    <aside className="border-border bg-muted/40 overflow-y-auto border-t p-4 pb-[calc(1rem+env(safe-area-inset-bottom))] lg:border-t-0 lg:border-l lg:p-6">
      <h3 className="font-display text-xl">Order summary</h3>
      <ul className="mt-4 max-h-56 space-y-3 overflow-y-auto">
        {items.map((item) => (
          <li
            key={getCartItemKey(item)}
            className="grid grid-cols-[3.5rem_minmax(0,1fr)_auto] gap-3 text-sm"
          >
            <span className="bg-muted relative size-14 overflow-hidden rounded-lg">
              <Image
                src={getCartItemImage(item)}
                alt={item.product.name}
                fill
                sizes="56px"
                className="object-cover"
              />
            </span>
            <div className="min-w-0">
              <p>
                {item.product.name}{" "}
                <span className="text-muted-foreground">× {item.quantity}</span>
              </p>
              {item.selectedVariant ? (
                <div className="text-muted-foreground mt-1 text-xs">
                  <p>
                    {item.selectedVariant.name} · SKU:{" "}
                    {item.selectedVariant.sku}
                  </p>
                  <p>
                    {Object.entries(item.selectedVariant.attributes)
                      .map(([name, value]) => `${name}: ${value}`)
                      .join(" · ")}
                  </p>
                </div>
              ) : item.variantSku ? (
                <p className="text-muted-foreground mt-1 text-xs">
                  SKU: {item.variantSku}
                </p>
              ) : null}
              {item.customization?.text ? (
                <p className="text-muted-foreground mt-2 text-xs whitespace-pre-wrap">
                  Message: {item.customization.text}
                </p>
              ) : null}
              {item.customization?.spotifyLink ? (
                <p className="text-muted-foreground mt-1 text-xs break-all">
                  Spotify: {item.customization.spotifyLink}
                </p>
              ) : null}
              {item.customization?.images?.length ? (
                <ul
                  className="mt-2 flex flex-wrap gap-2"
                  aria-label="Order customization images"
                >
                  {item.customization.images.map((source, index) => (
                    <li
                      key={`${source}-${index}`}
                      className="bg-muted relative size-12 overflow-hidden rounded-lg"
                    >
                      <CustomizationImage
                        source={source}
                        alt={`${item.product.name} customization ${index + 1}`}
                      />
                    </li>
                  ))}
                </ul>
              ) : null}
            </div>
            <span className="tabular-nums">
              {money.format(getCartItemPrice(item) * item.quantity)}
            </span>
          </li>
        ))}
      </ul>
      <div className="border-border mt-5 border-t pt-4">
        <div className="flex justify-between font-semibold">
          <span>Estimated subtotal</span>
          <span>{money.format(subtotal)}</span>
        </div>
        <p className="text-muted-foreground mt-2 text-xs">
          Final pricing and shipping are calculated by the server when you place
          the order.
        </p>
      </div>
      <button
        type="submit"
        disabled={submitting}
        className="button-base bg-primary text-primary-foreground mt-5 w-full rounded-full"
        aria-live="polite"
      >
        {submitting ? (
          <>
            <LoaderCircle className="size-4 animate-spin" />
            {uploadLabel || "Placing Order..."}
          </>
        ) : (
          "Place Order"
        )}
      </button>
    </aside>
  );
}
function Success({
  result,
  close,
}: {
  result: OrderCreateResponse;
  close: () => void;
}) {
  const { order } = result;
  return (
    <div className="center flex-1 overflow-y-auto p-6 text-center">
      <div className="max-w-md">
        <span className="bg-success/10 text-success center mx-auto size-16 rounded-full">
          <Check className="size-8" />
        </span>
        <p className="text-primary mt-5 text-xs font-semibold tracking-widest uppercase">
          Order confirmed
        </p>
        <h3 className="font-display mt-2 text-4xl">
          Thank you for your order.
        </h3>
        <dl className="border-border mt-7 divide-y rounded-xl border text-left">
          <div className="flex justify-between p-4">
            <dt className="text-muted-foreground">Order number</dt>
            <dd className="font-semibold">{order.orderNumber}</dd>
          </div>
          <div className="flex justify-between p-4">
            <dt className="text-muted-foreground">Total</dt>
            <dd className="font-semibold">
              {money.format(order.pricing.grandTotal / 100)}
            </dd>
          </div>
          <div className="flex justify-between p-4">
            <dt className="text-muted-foreground">Payment</dt>
            <dd className="font-semibold">
              {order.payment.method === "cod"
                ? "Cash on Delivery"
                : "Partial Cash on Delivery"}{" "}
              · {order.payment.status}
            </dd>
          </div>
        </dl>
        <Link
          href="/products"
          onClick={close}
          className="button-base bg-primary text-primary-foreground mt-7 w-full rounded-full"
        >
          Continue shopping
        </Link>
      </div>
    </div>
  );
}
