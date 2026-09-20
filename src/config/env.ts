function getPositiveNumber(value: string | undefined, fallback: number) {
  const parsedValue = Number(value);

  return Number.isFinite(parsedValue) && parsedValue > 0
    ? parsedValue
    : fallback;
}

function getRequiredPublicUrl(name: "NEXT_PUBLIC_API_URL"): string {
  const value = process.env.NEXT_PUBLIC_API_URL?.trim();

  if (!value) {
    throw new Error(`${name} must be configured with the NestJS backend URL.`);
  }

  return value.replace(/\/$/, "");
}

function getPaymentStatusRoute(value: string | undefined): string {
  const route = value?.trim() || "/payment/status";
  if (
    !route.startsWith("/") ||
    route.startsWith("//") ||
    route.includes("?") ||
    route.includes("#")
  )
    throw new Error(
      "NEXT_PUBLIC_PHONEPE_STATUS_ROUTE must be a root-relative path without a query or fragment.",
    );
  return route.replace(/\/$/, "") || "/";
}

function getPaymentRedirectBehavior(value: string | undefined): "full-page" {
  const behavior = value?.trim() || "full-page";
  if (behavior !== "full-page")
    throw new Error("NEXT_PUBLIC_PHONEPE_REDIRECT_BEHAVIOR must be full-page.");
  return behavior;
}

export const env = {
  apiUrl: getRequiredPublicUrl("NEXT_PUBLIC_API_URL"),
  apiTimeoutMs: getPositiveNumber(
    process.env.NEXT_PUBLIC_API_TIMEOUT_MS,
    15_000,
  ),
  payment: {
    statusRoute: getPaymentStatusRoute(
      process.env.NEXT_PUBLIC_PHONEPE_STATUS_ROUTE,
    ),
    redirectBehavior: getPaymentRedirectBehavior(
      process.env.NEXT_PUBLIC_PHONEPE_REDIRECT_BEHAVIOR,
    ),
    pollIntervalMs: getPositiveNumber(
      process.env.NEXT_PUBLIC_PHONEPE_POLL_INTERVAL_MS,
      3_000,
    ),
    pollTimeoutMs: getPositiveNumber(
      process.env.NEXT_PUBLIC_PHONEPE_POLL_TIMEOUT_MS,
      2 * 60_000,
    ),
    recoveryMaxAgeMs: getPositiveNumber(
      process.env.NEXT_PUBLIC_PHONEPE_RECOVERY_MAX_AGE_MS,
      24 * 60 * 60_000,
    ),
  },
};
